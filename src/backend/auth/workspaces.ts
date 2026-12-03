import "server-only";

import { requireSession } from "@/backend/auth/session";
import { Organization } from "@/backend/modules/organizations/models/organization";
import { OrganizationMembership } from "@/backend/modules/organizations/models/membership";

export async function getCurrentWorkspaceAccess() {
  try {
    const auth = await requireSession();
    if (!auth.authenticated)
      return { authenticated: false as const, reason: "unauthenticated" as const };

    if (auth.user.platformRole === "platform_super_admin") {
      return { ...auth, workspaces: [] as const };
    }

    const memberships = await OrganizationMembership.find({
      userId: auth.user.id,
      status: "active",
    })
      .select("organizationId role")
      .lean()
      .exec();

    const organizations = await Organization.find({
      _id: { $in: memberships.map((membership) => membership.organizationId) },
      status: "active",
    })
      .select("_id name ownerUserId")
      .sort({ name: 1 })
      .lean()
      .exec();

    const ownerIds = new Map<string, string>();
    for (const organization of organizations) {
      if (organization.ownerUserId) {
        ownerIds.set(organization._id.toString(), organization.ownerUserId.toString());
      }
    }

    const organizationsMissingOwner = organizations
      .filter((organization) => !organization.ownerUserId)
      .map((organization) => organization._id);
    if (organizationsMissingOwner.length > 0) {
      const membershipsByOrganization = await OrganizationMembership.find({
        organizationId: { $in: organizationsMissingOwner },
      })
        .sort({ organizationId: 1, createdAt: 1, _id: 1 })
        .select("organizationId userId")
        .lean()
        .exec();
      for (const membership of membershipsByOrganization) {
        const organizationId = membership.organizationId.toString();
        if (!ownerIds.has(organizationId)) {
          ownerIds.set(organizationId, membership.userId.toString());
        }
      }
    }
    const roles = new Map(
      memberships.map((membership) => [membership.organizationId.toString(), membership.role]),
    );

    return {
      ...auth,
      workspaces: organizations.map((organization) => ({
        id: organization._id.toString(),
        name: organization.name,
        role: roles.get(organization._id.toString())!,
        isOwner: ownerIds.get(organization._id.toString()) === auth.user.id,
      })),
    };
  } catch {
    return { authenticated: false as const, reason: "unavailable" as const };
  }
}
