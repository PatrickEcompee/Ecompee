import "server-only";

import { Types } from "mongoose";
import type { AuthenticatedActor } from "@/shared/types/tenant";
import type { Permission } from "@/shared/constants/permissions";
import { hasPermission } from "@/shared/constants/permissions";
import { Organization } from "@/backend/modules/organizations/models/organization";
import { OrganizationMembership } from "@/backend/modules/organizations/models/membership";
import { requireSession } from "@/backend/auth/session";
import { apiError } from "@/backend/utils/api-response";

export type TenantAccessResult =
  | {
      allowed: true;
      organizationId: string;
      role: "contractor_admin" | "contractor_reviewer";
      isOwner: boolean;
      ownerUserId: string | null;
    }
  | { allowed: false; reason: "unauthenticated" | "forbidden" | "unavailable" };

/** Resolve tenant access only from verified server-side memberships, never request claims. */
export function resolveTenantAccess(
  actor: AuthenticatedActor | null,
  requestedOrganizationId: string,
  permission: Permission,
): TenantAccessResult {
  if (!actor) return { allowed: false, reason: "unauthenticated" };

  const membership = actor.memberships.find(
    (candidate) => candidate.organizationId === requestedOrganizationId,
  );
  if (!membership || !hasPermission(membership.role, permission)) {
    return { allowed: false, reason: "forbidden" };
  }

  return {
    allowed: true,
    organizationId: membership.organizationId,
    role: membership.role,
    isOwner: false,
    ownerUserId: null,
  };
}

/** Verify the active session, user, membership and organization from server-side records. */
export async function authorizeCurrentTenantAccess(
  requestedOrganizationId: string,
  permission: Permission,
): Promise<TenantAccessResult> {
  let auth: Awaited<ReturnType<typeof requireSession>>;
  try {
    auth = await requireSession();
  } catch {
    return { allowed: false, reason: "unavailable" };
  }
  if (!auth.authenticated) return { allowed: false, reason: "unauthenticated" };
  if (auth.user.platformRole === "platform_super_admin") {
    return { allowed: false, reason: "forbidden" };
  }

  if (!Types.ObjectId.isValid(requestedOrganizationId)) {
    return { allowed: false, reason: "forbidden" };
  }

  const organizationId = new Types.ObjectId(requestedOrganizationId);
  try {
    const [organization, membership] = await Promise.all([
      Organization.findOne({ _id: organizationId, status: "active" })
        .select("_id ownerUserId")
        .lean()
        .exec(),
      OrganizationMembership.findOne({
        organizationId,
        userId: auth.session.user.id,
        status: "active",
      })
        .select("organizationId userId role")
        .lean()
        .exec(),
    ]);

    if (!organization || !membership) return { allowed: false, reason: "forbidden" };

    let ownerUserId = organization.ownerUserId?.toString() ?? null;
    if (!ownerUserId) {
      // Registration created the workspace owner's membership first in legacy records.
      const firstMembership = await OrganizationMembership.findOne({ organizationId })
        .sort({ createdAt: 1, _id: 1 })
        .select("userId")
        .lean()
        .exec();
      if (firstMembership) {
        ownerUserId = firstMembership.userId.toString();
        await Organization.updateOne(
          {
            _id: organizationId,
            $or: [{ ownerUserId: { $exists: false } }, { ownerUserId: null }],
          },
          { $set: { ownerUserId: firstMembership.userId } },
        ).exec();
      }
    }

    let role = membership.role;
    const isOwner = ownerUserId === auth.session.user.id;
    if (isOwner && role === "contractor_reviewer") {
      await OrganizationMembership.updateOne(
        { organizationId, userId: membership.userId, status: "active" },
        { $set: { role: "contractor_admin" } },
      ).exec();
      role = "contractor_admin";
    }
    if (role !== "contractor_admin" && role !== "contractor_reviewer") {
      return { allowed: false, reason: "forbidden" };
    }

    const actor: AuthenticatedActor = {
      userId: auth.session.user.id,
      role,
      memberships: [{ organizationId: membership.organizationId.toString(), role }],
    };
    const result = resolveTenantAccess(actor, requestedOrganizationId, permission);
    if (!result.allowed) return result;

    return {
      ...result,
      ownerUserId,
      isOwner,
    };
  } catch {
    return { allowed: false, reason: "unavailable" };
  }
}

export function tenantAccessErrorResponse(
  result: Extract<TenantAccessResult, { allowed: false }>,
): Response;
export function tenantAccessErrorResponse(result: TenantAccessResult): Response | null;
export function tenantAccessErrorResponse(result: TenantAccessResult): Response | null {
  if (result.allowed) return null;
  if (result.reason === "unauthenticated") {
    return apiError("UNAUTHENTICATED", "Authentication is required.", 401);
  }
  if (result.reason === "unavailable") {
    return apiError("SERVICE_UNAVAILABLE", "Authorization is temporarily unavailable.", 503);
  }
  return apiError("FORBIDDEN", "You do not have permission to access this resource.", 403);
}
