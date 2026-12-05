import "server-only";

import { User } from "@/backend/modules/users/models/user";
import { Organization } from "@/backend/modules/organizations/models/organization";
import { OrganizationMembership } from "@/backend/modules/organizations/models/membership";

export type UserMfaSecurity = {
  _id: { toString(): string };
  name: string;
  email: string;
  status: "active" | "disabled";
  passwordHash?: string;
  sessionVersion: number;
  mfaEnabledAt?: Date;
  mfaLastTotpCounter?: number;
  mfaSecret?: { iv?: string | null; ciphertext?: string | null; authTag?: string | null } | null;
  mfaPendingSecret?: {
    iv?: string | null;
    ciphertext?: string | null;
    authTag?: string | null;
  } | null;
  mfaPendingExpiresAt?: Date;
  mfaRecoveryCodeHashes?: string[];
  mfaEnrollmentRequired?: boolean;
};

export type UserProfile = {
  name: string;
  email: string;
  jobTitle: string;
  contactNumber: string;
};

function toUserProfile(user: {
  name: string;
  email: string;
  jobTitle?: string | null;
  contactNumber?: string | null;
}): UserProfile {
  return {
    name: user.name,
    email: user.email,
    jobTitle: user.jobTitle ?? "",
    contactNumber: user.contactNumber ?? "",
  };
}

export async function getProfileByUserId(userId: string): Promise<UserProfile | null> {
  const user = await User.findOne({ _id: userId, status: "active" })
    .select("name email jobTitle contactNumber")
    .lean()
    .exec();
  return user ? toUserProfile(user) : null;
}

export async function updateProfileByUserId(
  userId: string,
  input: Pick<UserProfile, "name" | "jobTitle" | "contactNumber">,
): Promise<UserProfile | null> {
  const user = await User.findOneAndUpdate(
    { _id: userId, status: "active" },
    { $set: input },
    { new: true, runValidators: true },
  )
    .select("name email jobTitle contactNumber")
    .lean()
    .exec();
  return user ? toUserProfile(user) : null;
}

export async function getPasswordHashByUserId(userId: string): Promise<string | null> {
  const user = await User.findOne({ _id: userId, status: "active" })
    .select("+passwordHash")
    .lean()
    .exec();
  return user?.passwordHash ?? null;
}

export async function updatePasswordByUserId(
  userId: string,
  currentPasswordHash: string,
  newPasswordHash: string,
): Promise<boolean> {
  const result = await User.updateOne(
    { _id: userId, status: "active", passwordHash: currentPasswordHash },
    { $set: { passwordHash: newPasswordHash }, $inc: { sessionVersion: 1 } },
  ).exec();
  return result.modifiedCount === 1;
}

export async function getMfaSecurityByUserId(userId: string): Promise<UserMfaSecurity | null> {
  return (await User.findOne({ _id: userId, status: "active" })
    .select(
      "+passwordHash +mfaSecret.iv +mfaSecret.ciphertext +mfaSecret.authTag +mfaEnabledAt +mfaLastTotpCounter +mfaPendingSecret.iv +mfaPendingSecret.ciphertext +mfaPendingSecret.authTag +mfaPendingExpiresAt +mfaRecoveryCodeHashes",
    )
    .lean()
    .exec()) as UserMfaSecurity | null;
}

export async function getMfaStatusByUserId(userId: string) {
  const user = await User.findOne({ _id: userId, status: "active" })
    .select("+mfaEnabledAt +mfaRecoveryCodeHashes mfaEnrollmentRequired")
    .lean()
    .exec();
  if (!user) return null;
  return {
    enabled: Boolean(user.mfaEnabledAt),
    enabledAt: user.mfaEnabledAt ?? null,
    recoveryCodesRemaining: user.mfaRecoveryCodeHashes?.length ?? 0,
    enrollmentRequired: Boolean(user.mfaEnrollmentRequired),
  };
}

export async function startMfaEnrollmentByUserId(
  userId: string,
  pendingSecret: { iv: string; ciphertext: string; authTag: string },
  expiresAt: Date,
) {
  const result = await User.updateOne(
    { _id: userId, status: "active", mfaEnabledAt: { $exists: false } },
    { $set: { mfaPendingSecret: pendingSecret, mfaPendingExpiresAt: expiresAt } },
  );
  return result.modifiedCount === 1;
}

export async function activateMfaByUserId(input: {
  userId: string;
  pendingSecret: { iv: string; ciphertext: string; authTag: string };
  activeSecret: { iv: string; ciphertext: string; authTag: string };
  recoveryCodeHashes: string[];
  counter: number;
  now: Date;
}) {
  const result = await User.updateOne(
    {
      _id: input.userId,
      status: "active",
      mfaEnabledAt: { $exists: false },
      "mfaPendingSecret.iv": input.pendingSecret.iv,
      "mfaPendingSecret.ciphertext": input.pendingSecret.ciphertext,
      "mfaPendingSecret.authTag": input.pendingSecret.authTag,
      mfaPendingExpiresAt: { $gt: input.now },
    },
    {
      $set: {
        mfaSecret: input.activeSecret,
        mfaEnabledAt: input.now,
        mfaLastTotpCounter: input.counter,
        mfaRecoveryCodeHashes: input.recoveryCodeHashes,
        mfaEnrollmentRequired: false,
      },
      $unset: { mfaPendingSecret: 1, mfaPendingExpiresAt: 1 },
      $inc: { sessionVersion: 1 },
    },
  );
  return result.modifiedCount === 1;
}

export async function advanceMfaTotpCounterByUserId(userId: string, counter: number) {
  const result = await User.updateOne(
    {
      _id: userId,
      status: "active",
      mfaEnabledAt: { $exists: true },
      $or: [{ mfaLastTotpCounter: { $lt: counter } }, { mfaLastTotpCounter: { $exists: false } }],
    },
    { $set: { mfaLastTotpCounter: counter } },
  );
  return result.modifiedCount === 1;
}

export async function consumeMfaRecoveryCodeByUserId(userId: string, hash: string) {
  const result = await User.updateOne(
    { _id: userId, status: "active", mfaEnabledAt: { $exists: true }, mfaRecoveryCodeHashes: hash },
    { $pull: { mfaRecoveryCodeHashes: hash } },
  );
  return result.modifiedCount === 1;
}

export async function replaceMfaRecoveryCodesByUserId(userId: string, hashes: string[]) {
  const result = await User.updateOne(
    { _id: userId, status: "active", mfaEnabledAt: { $exists: true } },
    { $set: { mfaRecoveryCodeHashes: hashes } },
  );
  return result.modifiedCount === 1;
}

export async function replaceMfaRecoveryCodesWithFactorByUserId(input: {
  userId: string;
  sessionVersion: number;
  hashes: string[];
  factor: { totpCounter: number } | { recoveryHash: string };
}) {
  const factorFilter = "totpCounter" in input.factor
    ? {
        $or: [
          { mfaLastTotpCounter: { $lt: input.factor.totpCounter } },
          { mfaLastTotpCounter: { $exists: false } },
        ],
      }
    : { mfaRecoveryCodeHashes: input.factor.recoveryHash };
  const set = {
    mfaRecoveryCodeHashes: input.hashes,
    ...( "totpCounter" in input.factor
      ? { mfaLastTotpCounter: input.factor.totpCounter }
      : {}),
  };
  const result = await User.updateOne(
    {
      _id: input.userId,
      status: "active",
      sessionVersion: input.sessionVersion,
      mfaEnabledAt: { $exists: true },
      ...factorFilter,
    },
    { $set: set },
  );
  return result.modifiedCount === 1;
}

export async function disableMfaWithFactorByUserId(input: {
  userId: string;
  sessionVersion: number;
  factor: { totpCounter: number } | { recoveryHash: string };
}) {
  const factorFilter = "totpCounter" in input.factor
    ? {
        $or: [
          { mfaLastTotpCounter: { $lt: input.factor.totpCounter } },
          { mfaLastTotpCounter: { $exists: false } },
        ],
      }
    : { mfaRecoveryCodeHashes: input.factor.recoveryHash };
  const result = await User.updateOne(
    {
      _id: input.userId,
      status: "active",
      sessionVersion: input.sessionVersion,
      mfaEnabledAt: { $exists: true },
      ...factorFilter,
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
      $set: { mfaEnrollmentRequired: false },
      $inc: { sessionVersion: 1 },
    },
  );
  return result.modifiedCount === 1;
}

export async function disableMfaByUserId(userId: string) {
  const result = await User.updateOne(
    { _id: userId, status: "active", mfaEnabledAt: { $exists: true } },
    {
      $unset: {
        mfaSecret: 1,
        mfaEnabledAt: 1,
        mfaLastTotpCounter: 1,
        mfaPendingSecret: 1,
        mfaPendingExpiresAt: 1,
        mfaRecoveryCodeHashes: 1,
      },
      $set: { mfaEnrollmentRequired: false },
      $inc: { sessionVersion: 1 },
    },
  );
  return result.modifiedCount === 1;
}

export async function getMfaEligibilityMembershipsByUserId(userId: string) {
  const memberships = await OrganizationMembership.find({
    userId,
    status: "active",
    role: "contractor_admin",
  })
    .select("organizationId role status")
    .lean()
    .exec();
  if (memberships.length === 0) return [];

  const organizations = await Organization.find({
    _id: { $in: memberships.map((membership) => membership.organizationId) },
    ownerUserId: userId,
    status: "active",
  })
    .select("_id ownerUserId")
    .lean()
    .exec();
  const ownedIds = new Set(organizations.map((organization) => organization._id.toString()));
  return memberships
    .filter((membership) => ownedIds.has(membership.organizationId.toString()))
    .map((membership) => ({
      organizationId: membership.organizationId.toString(),
      ownerUserId: userId,
      role: membership.role,
      status: membership.status,
    }));
}
