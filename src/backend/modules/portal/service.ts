import "server-only";

import { Types } from "mongoose";
import { createActionToken, hashActionToken } from "@/backend/auth/action-token";
import { requireSession } from "@/backend/auth/session";
import { sendTransactionalEmail } from "@/backend/integrations/email/mailer";
import { createInvitationEmailTemplate } from "@/backend/integrations/email/transactional-templates";
import { recordAuditEvent } from "@/backend/modules/audit/service";
import { isDuplicateKeyError } from "@/backend/modules/shared/record-utils";
import { hashPassword } from "@/backend/security/passwords";
import { authorizeCurrentTenantAccess } from "@/backend/security/tenant-access";
import { getServerEnv } from "@/config/env";
import type { AuditAction } from "@/shared/constants/audit";
import { registrationSchema } from "@/shared/validations/auth";
import * as repository from "./repository";

const inviteLifetimeMs = 48 * 60 * 60_000;

async function authorizeSubcontractor(organizationId: string, subcontractorId: string) {
  const access = await authorizeCurrentTenantAccess(organizationId, "organization:manage");
  if (!access.allowed) return access;
  const subcontractor = Types.ObjectId.isValid(subcontractorId)
    ? await repository.findActiveSubcontractor(access.organizationId, subcontractorId)
    : null;
  if (!subcontractor) return { allowed: false as const, reason: "not_found" as const };
  const auth = await requireSession();
  if (!auth.authenticated) return { allowed: false as const, reason: "unauthenticated" as const };
  return {
    allowed: true as const,
    organizationId: access.organizationId,
    subcontractor,
    actorId: auth.user.id,
  };
}

const audit = (
  action: AuditAction,
  organizationId: string,
  subcontractorId: string,
  actorUserId: string,
) =>
  recordAuditEvent({
    action,
    actorType: "user",
    actorUserId,
    organizationId,
    targetType: "subcontractor",
    targetId: subcontractorId,
  });

export async function getPortalAccess(
  organizationId: string,
  subcontractorId: string,
  now = new Date(),
) {
  const context = await authorizeSubcontractor(organizationId, subcontractorId);
  if (!context.allowed) return context;
  const record = await repository.findAccess(context.organizationId, subcontractorId);
  return {
    allowed: true as const,
    portal: {
      status: record?.status ?? ("none" as const),
      email: record?.email ?? context.subcontractor.email,
      hasAccount: Boolean(record?.userId),
      inviteExpired:
        record?.status === "invited" && Boolean(record.expiresAt && record.expiresAt <= now),
    },
  };
}

export async function invitePortalUser(organizationId: string, subcontractorId: string) {
  const context = await authorizeSubcontractor(organizationId, subcontractorId);
  if (!context.allowed) return context;
  const env = getServerEnv();
  const base = new URL(env.APP_URL);
  if (env.NODE_ENV === "production" && base.protocol !== "https:")
    throw new Error("HTTPS application URL required.");
  if (!env.RESEND_API_KEY || !env.RESEND_FROM_EMAIL) throw new Error("Email is not configured.");

  const record = await repository.findAccess(context.organizationId, subcontractorId);
  if (record?.status === "active" || (record?.status === "disabled" && record.userId))
    return { allowed: false as const, reason: "already_has_account" as const };

  const email = context.subcontractor.email.trim().toLowerCase();
  const user = await repository.findUserByEmail(email);
  if (
    user &&
    (user.platformRole === "platform_super_admin" ||
      (await repository.isWorkspaceMember(context.organizationId, String(user._id))))
  )
    return { allowed: false as const, reason: "email_in_use" as const };
  const organization = await repository.findActiveOrganization(context.organizationId);
  if (!organization) return { allowed: false as const, reason: "forbidden" as const };

  const token = createActionToken();
  const tokenHash = hashActionToken(token);
  if (!tokenHash) throw new Error("Token generation failed.");
  await repository.saveInvite(context.organizationId, subcontractorId, {
    email,
    tokenHash,
    expiresAt: new Date(Date.now() + inviteLifetimeMs),
    invitedBy: context.actorId,
  });
  const link = new URL("/invite", base);
  link.searchParams.set("token", token);
  try {
    await sendTransactionalEmail({
      to: email,
      subject: "Invitation to ECOMPEE",
      ...createInvitationEmailTemplate({
        organizationName: organization.name,
        invitationUrl: link.toString(),
      }),
    });
  } catch (error) {
    await repository.deleteInvite(tokenHash);
    throw error;
  }
  await audit("portal.invited", context.organizationId, subcontractorId, context.actorId);
  return { allowed: true as const };
}

export async function setPortalAccessEnabled(
  organizationId: string,
  subcontractorId: string,
  enabled: boolean,
) {
  const context = await authorizeSubcontractor(organizationId, subcontractorId);
  if (!context.allowed) return context;
  const result = enabled
    ? await repository.enableAccess(context.organizationId, subcontractorId)
    : await repository.disableAccess(context.organizationId, subcontractorId);
  if (!result.modifiedCount) return { allowed: false as const, reason: "not_found" as const };
  await audit(
    enabled ? "portal.access_enabled" : "portal.access_disabled",
    context.organizationId,
    subcontractorId,
    context.actorId,
  );
  return { allowed: true as const };
}

export async function acceptPortalInvitation(
  tokenHash: string,
  name: string,
  password: string,
  sessionUserId: string | null,
) {
  const invite = await repository.findOpenInvite(tokenHash, new Date());
  if (!invite) return false;
  const organizationId = String(invite.organizationId);
  const subcontractorId = String(invite.subcontractorId);
  const [organization, subcontractor] = await Promise.all([
    repository.findActiveOrganization(organizationId),
    repository.findActiveSubcontractor(organizationId, subcontractorId),
  ]);
  if (!organization || !subcontractor) return false;

  const existing = await repository.findUserByEmail(invite.email);
  if (
    existing &&
    (sessionUserId !== String(existing._id) ||
      existing.status !== "active" ||
      existing.platformRole === "platform_super_admin")
  )
    return false;
  let userId = existing ? String(existing._id) : null;
  if (!userId) {
    if (
      !registrationSchema.shape.name.safeParse(name).success ||
      !registrationSchema.shape.password.safeParse(password).success
    )
      return false;
    try {
      const user = await repository.createPortalUser({
        email: invite.email,
        name,
        passwordHash: await hashPassword(password),
      });
      userId = String(user._id);
    } catch (error) {
      if (isDuplicateKeyError(error)) return false;
      throw error;
    }
  }
  const activated = await repository.activateInvite(String(invite._id), tokenHash, userId);
  if (!activated.modifiedCount) return false;
  await audit("portal.invite_accepted", organizationId, subcontractorId, userId);
  return { email: invite.email, sessionMatchesInvite: Boolean(existing) };
}

export async function listCurrentPortals() {
  const auth = await requireSession();
  if (!auth.authenticated) return { authenticated: false as const };
  const records = await repository.findActiveAccessForUser(auth.user.id);
  const portals = await Promise.all(
    records.map(async (record) => {
      const organizationId = String(record.organizationId);
      const [organization, subcontractor] = await Promise.all([
        repository.findActiveOrganization(organizationId),
        repository.findActiveSubcontractor(organizationId, String(record.subcontractorId)),
      ]);
      if (!organization || !subcontractor) return null;
      return {
        id: String(record._id),
        organizationId,
        subcontractorId: String(record.subcontractorId),
        organizationName: organization.name,
        subcontractor: {
          name: subcontractor.name,
          contact: subcontractor.contact,
          email: subcontractor.email,
          phone: subcontractor.phone,
          address: subcontractor.address,
        },
      };
    }),
  );
  return {
    authenticated: true as const,
    userId: auth.user.id,
    userName: auth.user.name,
    userEmail: auth.user.email,
    portals: portals.filter((portal) => portal !== null),
  };
}
