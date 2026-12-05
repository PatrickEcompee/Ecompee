import "server-only";

import { SecurityAuditEvent } from "@/backend/modules/security/models/security-audit-event";
import { User } from "@/backend/modules/users/models/user";
import { OrganizationMembership } from "@/backend/modules/organizations/models/membership";
import { Organization } from "@/backend/modules/organizations/models/organization";

export type SecurityAuditEventInput = {
  actorUserId?: string;
  actorType?: "user" | "operations";
  operatorIdentity?: string;
  secondApproverIdentity?: string;
  targetUserId: string;
  organizationId?: string;
  action: string;
  reason?: string;
  verificationReference?: string;
  correlationId?: string;
};

export async function writeSecurityAuditEvent(input: SecurityAuditEventInput) {
  await SecurityAuditEvent.create({
    actorUserId: input.actorUserId,
    actorType: input.actorType ?? "user",
    operatorIdentity: input.operatorIdentity,
    secondApproverIdentity: input.secondApproverIdentity,
    targetUserId: input.targetUserId,
    organizationId: input.organizationId,
    action: input.action,
    reason: input.reason,
    verificationReference: input.verificationReference,
    correlationId: input.correlationId,
    occurredAt: new Date(),
  });
}

export async function findOwnerCompanyAdminByEmail(email: string) {
  const user = await User.findOne({ email, status: "active", platformRole: null })
    .select("_id email mfaEnrollmentRequired +mfaEnabledAt")
    .lean()
    .exec();
  if (!user) return null;
  const memberships = await OrganizationMembership.find({
    userId: user._id,
    status: "active",
    role: "contractor_admin",
  })
    .select("organizationId")
    .lean()
    .exec();
  if (!memberships.length) return null;
  const organization = await Organization.findOne({
    _id: { $in: memberships.map((membership) => membership.organizationId) },
    ownerUserId: user._id,
    status: "active",
  })
    .select("_id")
    .sort({ _id: 1 })
    .lean()
    .exec();
  if (!organization) return null;
  return {
    userId: user._id.toString(),
    organizationId: organization._id.toString(),
    email: user.email,
    isActiveOwnerAdmin: true,
    hasMfaState: Boolean(user.mfaEnabledAt || user.mfaEnrollmentRequired),
  };
}

export async function resetOwnerMfaByUserId(userId: string) {
  const result = await User.updateOne(
    {
      _id: userId,
      status: "active",
      $or: [{ mfaEnabledAt: { $exists: true } }, { mfaEnrollmentRequired: true }],
    },
    {
      $unset: {
        mfaSecret: 1,
        mfaEnabledAt: 1,
        mfaLastTotpCounter: 1,
        mfaPendingSecret: 1,
        mfaPendingExpiresAt: 1,
        mfaRecoveryCodeHashes: 1,
      },
      $set: { mfaEnrollmentRequired: true },
      $inc: { sessionVersion: 1 },
    },
  );
  return result.modifiedCount === 1;
}
