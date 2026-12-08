import "server-only";
import { authorizeCurrentTenantAccess } from "@/backend/security/tenant-access";
import { requireSession } from "@/backend/auth/session";
import { connectDatabase } from "@/backend/database/mongoose";
import { Invitation } from "@/backend/modules/organizations/models/invitation";
import { Organization } from "@/backend/modules/organizations/models/organization";
import { OrganizationMembership } from "@/backend/modules/organizations/models/membership";
import { User } from "@/backend/modules/users/models/user";
import { sendTransactionalEmail } from "@/backend/integrations/email/mailer";
import { createInvitationEmailTemplate } from "@/backend/integrations/email/transactional-templates";
import { hashPassword } from "@/backend/security/passwords";
import { createActionToken, hashActionToken } from "@/backend/auth/action-token";
import { getServerEnv } from "@/config/env";
import { isDuplicateKeyError } from "@/backend/modules/shared/record-utils";
import { findOpenInvite } from "@/backend/modules/portal/repository";
import { acceptPortalInvitation } from "@/backend/modules/portal/service";
import { registrationSchema } from "@/shared/validations/auth";
import { Types } from "mongoose";
async function authorizeWorkspaceOwner(organizationId: string) {
  const access = await authorizeCurrentTenantAccess(organizationId, "users:invite");
  if (!access.allowed || access.isOwner) return access;
  return { allowed: false as const, reason: "forbidden" as const };
}
export async function inviteStaff(
  organizationId: string,
  email: string,
  role: "contractor_admin" | "contractor_reviewer",
) {
  const access = await authorizeWorkspaceOwner(organizationId);
  if (!access.allowed) return access;
  const env = getServerEnv();
  const base = new URL(env.APP_URL);
  if (env.NODE_ENV === "production" && base.protocol !== "https:")
    throw new Error("HTTPS application URL required.");
  if (!env.RESEND_API_KEY || !env.RESEND_FROM_EMAIL)
    throw new Error("Email is not configured.");
  const org = await Organization.findOne({ _id: access.organizationId, status: "active" })
    .select("name")
    .lean()
    .exec();
  if (!org) return { allowed: false as const, reason: "forbidden" as const };
  const normalizedEmail = email.trim().toLowerCase();
  const existingUser = await User.findOne({ email: normalizedEmail }).select("_id").lean().exec();
  if (
    existingUser &&
    (await OrganizationMembership.exists({ organizationId: org._id, userId: existingUser._id }))
  ) {
    return { allowed: false as const, reason: "already_member" as const };
  }
  if (
    await Invitation.exists({
      organizationId: org._id,
      email: normalizedEmail,
      expiresAt: { $gt: new Date() },
    })
  ) {
    return { allowed: false as const, reason: "already_invited" as const };
  }
  const token = createActionToken();
  const tokenHash = hashActionToken(token);
  if (!tokenHash) throw new Error("Token generation failed.");
  await Invitation.create({
    organizationId: org._id,
    email: normalizedEmail,
    role,
    tokenHash,
    expiresAt: new Date(Date.now() + 48 * 60 * 60_000),
  });
  const link = new URL("/invite", base);
  link.searchParams.set("token", token);
  try {
    const emailContent = createInvitationEmailTemplate({
      organizationName: org.name,
      invitationUrl: link.toString(),
    });
    await sendTransactionalEmail({
      to: normalizedEmail,
      subject: "Invitation to ECOMPEE",
      ...emailContent,
    });
  } catch (error) {
    await Invitation.deleteOne({ tokenHash });
    throw error;
  }
  return { allowed: true as const };
}

export async function getTeam(organizationId: string) {
  const access = await authorizeWorkspaceOwner(organizationId);
  if (!access.allowed) return access;
  const [memberships, invitations] = await Promise.all([
    OrganizationMembership.find({ organizationId: access.organizationId })
      .select("userId role status createdAt")
      .sort({ createdAt: 1 })
      .lean()
      .exec(),
    Invitation.find({ organizationId: access.organizationId, expiresAt: { $gt: new Date() } })
      .select("_id email role createdAt expiresAt")
      .sort({ createdAt: -1 })
      .lean()
      .exec(),
  ]);
  const users = await User.find({ _id: { $in: memberships.map((item) => item.userId) } })
    .select("name email")
    .lean()
    .exec();
  const userById = new Map(users.map((user) => [user._id.toString(), user]));
  return {
    allowed: true as const,
    members: memberships.flatMap((item) => {
      const user = userById.get(item.userId.toString());
      return user
        ? [
            {
              id: item.userId.toString(),
              name: user.name,
              email: user.email,
              role: item.role,
              status: item.status,
              isOwner: item.userId.toString() === access.ownerUserId,
              joinedAt: item.createdAt,
            },
          ]
        : [];
    }),
    invitations: invitations.map((item) => ({
      id: item._id.toString(),
      email: item.email,
      role: item.role,
      createdAt: item.createdAt,
      expiresAt: item.expiresAt,
    })),
  };
}

export async function updateTeamMember(
  organizationId: string,
  memberId: string,
  input: { role?: "contractor_admin" | "contractor_reviewer"; status?: "active" | "suspended" },
) {
  const access = await authorizeWorkspaceOwner(organizationId);
  if (!access.allowed) return access;
  if (!Types.ObjectId.isValid(memberId))
    return { allowed: false as const, reason: "forbidden" as const };
  if (memberId === access.ownerUserId)
    return { allowed: false as const, reason: "forbidden" as const };
  const membership = await OrganizationMembership.findOne({
    organizationId: access.organizationId,
    userId: memberId,
  })
    .select("role status")
    .lean()
    .exec();
  if (!membership) return { allowed: false as const, reason: "forbidden" as const };
  const removingActiveAdmin =
    membership.role === "contractor_admin" &&
    membership.status === "active" &&
    (input.status === "suspended" || input.role === "contractor_reviewer");
  if (removingActiveAdmin) {
    const adminCount = await OrganizationMembership.countDocuments({
      organizationId: access.organizationId,
      role: "contractor_admin",
      status: "active",
    });
    if (adminCount <= 1) return { allowed: false as const, reason: "last_admin" as const };
  }
  await OrganizationMembership.updateOne(
    { organizationId: access.organizationId, userId: memberId },
    { $set: input },
  ).exec();
  return { allowed: true as const };
}

export async function revokeTeamInvitation(organizationId: string, invitationId: string) {
  const access = await authorizeWorkspaceOwner(organizationId);
  if (!access.allowed) return access;
  if (!Types.ObjectId.isValid(invitationId))
    return { allowed: false as const, reason: "forbidden" as const };
  const result = await Invitation.deleteOne({
    _id: invitationId,
    organizationId: access.organizationId,
  }).exec();
  if (result.deletedCount !== 1) return { allowed: false as const, reason: "forbidden" as const };
  return { allowed: true as const };
}

export async function getInvitationDetails(token: string) {
  const tokenHash = hashActionToken(token);
  if (!tokenHash) return null;
  await connectDatabase();
  const current = await requireSession();
  const now = new Date();
  const invitation =
    (await Invitation.findOne({ tokenHash, expiresAt: { $gt: now } })
      .select("email")
      .lean()
      .exec()) ?? (await findOpenInvite(tokenHash, now));
  if (!invitation) return null;
  const user = await User.findOne({ email: invitation.email }).select("_id").lean().exec();
  return {
    email: invitation.email,
    hasAccount: Boolean(user),
    signedIn: Boolean(user && current.authenticated && current.user.id === String(user._id)),
  };
}

export async function acceptInvitation(
  token: string,
  name: string,
  password: string,
): Promise<{ email: string; sessionMatchesInvite: boolean } | false> {
  const tokenHash = hashActionToken(token);
  if (!tokenHash) return false;
  await connectDatabase();
  const current = await requireSession();
  const invitation = await Invitation.findOne({ tokenHash, expiresAt: { $gt: new Date() } })
    .select("email organizationId role userId")
    .lean()
    .exec();
  if (!invitation)
    return acceptPortalInvitation(
      tokenHash,
      name,
      password,
      current.authenticated ? current.user.id : null,
    );
  const existing = await User.findOne({ email: invitation.email })
    .select("_id status platformRole")
    .lean()
    .exec();
  if (
    existing &&
    (!current.authenticated ||
      current.user.id !== existing._id.toString() ||
      existing.status !== "active" ||
      existing.platformRole === "platform_super_admin")
  )
    return false;
  if (
    !existing &&
    (!registrationSchema.shape.name.safeParse(name).success ||
      !registrationSchema.shape.password.safeParse(password).success)
  )
    return false;
  const passwordHash = existing ? null : await hashPassword(password);
  if (!(await Organization.exists({ _id: invitation.organizationId, status: "active" })))
    return false;

  let userId = existing?._id ?? invitation.userId;
  if (!userId) {
    await Invitation.collection.updateOne(
      { _id: invitation._id, $or: [{ userId: { $exists: false } }, { userId: null }] },
      { $set: { userId: new Types.ObjectId() } },
    );
    const savedInvite = await Invitation.collection.findOne(
      { _id: invitation._id },
      { projection: { userId: 1 } },
    );
    userId = savedInvite?.userId;
  }
  if (!userId) throw new Error("Invitation member identity is unavailable.");

  if (!existing) {
    try {
      await User.updateOne(
        { _id: userId, email: invitation.email },
        {
          $setOnInsert: {
            _id: userId,
            email: invitation.email,
            name,
            passwordHash,
            status: "active",
            sessionVersion: 0,
            platformRole: null,
          },
        },
        { upsert: true },
      ).exec();
    } catch (error) {
      if (
        !isDuplicateKeyError(error) ||
        !(await User.exists({ _id: userId, email: invitation.email }))
      )
        throw error;
    }
  }

  const membership = await OrganizationMembership.findOne({
    organizationId: invitation.organizationId,
    userId,
  })
    .select("status")
    .lean()
    .exec();
  if (membership && membership.status !== "active") return false;
  if (!membership) {
    try {
      await OrganizationMembership.updateOne(
        { organizationId: invitation.organizationId, userId },
        {
          $setOnInsert: {
            organizationId: invitation.organizationId,
            userId,
            role: invitation.role,
            status: "active",
          },
        },
        { upsert: true },
      ).exec();
    } catch (error) {
      if (
        !isDuplicateKeyError(error) ||
        !(await OrganizationMembership.exists({
          organizationId: invitation.organizationId,
          userId,
          status: "active",
        }))
      )
        throw error;
    }
  }
  await Invitation.deleteOne({ _id: invitation._id, tokenHash }).exec();
  return {
    email: invitation.email,
    sessionMatchesInvite: Boolean(
      existing && current.authenticated && current.user.id === existing._id.toString(),
    ),
  };
}
