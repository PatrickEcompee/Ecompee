import "server-only";

import { connectDatabase } from "@/backend/database/mongoose";
import { AuthRateLimit } from "@/backend/auth/models/auth-rate-limit";
import { PreAuthChallenge } from "@/backend/auth/models/pre-auth-challenge";
import { OrganizationMembership } from "@/backend/modules/organizations/models/membership";
import { User } from "@/backend/modules/users/models/user";
import { hasActiveAccess } from "@/backend/modules/portal/repository";
import {
  PASSWORD_FAILURE_LIMIT,
  PASSWORD_FAILURE_WINDOW_MS,
  type PreAuthAccount,
  type PreAuthChallenge as PreAuthChallengeInput,
  createPreAuthRepositoryCrypto,
} from "@/backend/auth/pre-auth";

const crypto = createPreAuthRepositoryCrypto();

function normalizeChallenge(value: unknown): PreAuthChallengeInput | null {
  if (!value || typeof value !== "object") return null;
  const challenge = value as Omit<PreAuthChallengeInput, "userId"> & {
    userId: { toString(): string } | string;
  };
  return { ...challenge, userId: challenge.userId.toString() } as PreAuthChallengeInput;
}

function mfaManagementKey(email: string) {
  return crypto.rateLimitKey(`mfa-management:${email}`);
}

export async function reserveMfaManagementAttempt(email: string, now: Date) {
  return reserveAccountAttempt(mfaManagementKey(email), now);
}

export async function clearMfaManagementAttempts(email: string) {
  await AuthRateLimit.deleteOne({ accountKey: mfaManagementKey(email) });
}

async function reserveAccountAttempt(accountKey: string, now: Date) {
  const cutoff = new Date(now.getTime() - PASSWORD_FAILURE_WINDOW_MS);
  try {
    await AuthRateLimit.updateOne(
      { accountKey },
      {
        $setOnInsert: {
          failures: [],
          expiresAt: new Date(now.getTime() + PASSWORD_FAILURE_WINDOW_MS),
        },
      },
      { upsert: true },
    );
  } catch (error) {
    // Another request may win the unique-key upsert. Continue against its record.
    if (!(typeof error === "object" && error !== null && "code" in error && error.code === 11000))
      throw error;
  }
  await AuthRateLimit.updateOne(
    { accountKey },
    {
      $pull: { failures: { $lte: cutoff } },
      $set: { expiresAt: new Date(now.getTime() + PASSWORD_FAILURE_WINDOW_MS) },
    },
  );
  try {
    const updated = await AuthRateLimit.findOneAndUpdate(
      {
        accountKey,
        $expr: {
          $lt: [{ $size: { $ifNull: ["$failures", []] } }, PASSWORD_FAILURE_LIMIT],
        },
      },
      {
        $push: { failures: now },
        $set: { expiresAt: new Date(now.getTime() + PASSWORD_FAILURE_WINDOW_MS) },
      },
      { returnDocument: "after" },
    )
      .lean()
      .exec();
    return Boolean(updated);
  } catch (error) {
    if (typeof error === "object" && error !== null && "code" in error && error.code === 11000)
      return false;
    throw error;
  }
}

export const preAuthRepository = {
  ...crypto,
  async findAccount(email: string): Promise<PreAuthAccount | null> {
    const user = await User.findOne({ email })
      .select("+passwordHash +mfaSecret.iv +mfaSecret.ciphertext +mfaSecret.authTag +mfaEnabledAt")
      .exec();
    if (!user?.passwordHash) return null;

    const isPlatformSuperAdmin = user.platformRole === "platform_super_admin";
    const hasActiveMembership =
      isPlatformSuperAdmin ||
      Boolean(await OrganizationMembership.exists({ userId: user._id, status: "active" })) ||
      (await hasActiveAccess(user._id.toString()));

    return {
      id: user._id.toString(),
      email: user.email,
      passwordHash: user.passwordHash,
      status: user.status,
      hasActiveMembership,
      sessionVersion: user.sessionVersion ?? 0,
      mfaRequired: Boolean(user.mfaEnabledAt && user.mfaSecret?.ciphertext),
      enrollmentRequired: Boolean(user.mfaEnrollmentRequired),
    };
  },
  async reservePasswordAttempt(accountKey: string, now: Date) {
    return reserveAccountAttempt(accountKey, now);
  },
  async clearPasswordAttempts(accountKey: string) {
    await AuthRateLimit.deleteOne({ accountKey });
  },
  async reserveMfaFactorAttempt(accountKey: string, now: Date) {
    return reserveAccountAttempt(accountKey, now);
  },
  async clearMfaFactorAttempts(accountKey: string) {
    await AuthRateLimit.deleteOne({ accountKey });
  },
  async createChallenge(challenge: PreAuthChallengeInput) {
    await PreAuthChallenge.create(challenge);
  },
  async findChallenge(tokenHash: string) {
    return normalizeChallenge(await PreAuthChallenge.findOne({ tokenHash })
      .select("+tokenHash")
      .lean()
      .exec());
  },
  async recordChallengeFailure(tokenHash: string, now: Date) {
    const result = await PreAuthChallenge.updateOne(
      {
        tokenHash,
        expiresAt: { $gt: now },
        consumedAt: { $exists: false },
        attempts: { $lt: 5 },
      },
      { $inc: { attempts: 1 } },
    );
    return result.modifiedCount === 1;
  },
  async consumeChallenge(tokenHash: string, now: Date, sessionVersion: number) {
    return normalizeChallenge(await PreAuthChallenge.findOneAndUpdate(
      {
        tokenHash,
        expiresAt: { $gt: now },
        consumedAt: { $exists: false },
        attempts: { $lt: 5 },
        sessionVersion,
      },
      { $set: { consumedAt: now } },
      { returnDocument: "after" },
    )
      .select("+tokenHash")
      .lean()
      .exec());
  },
  async completeMfaChallenge(
    tokenHash: string,
    now: Date,
    sessionVersion: number,
    factor: { totpCounter: number } | { recoveryHash: string },
  ) {
    const mongoose = await connectDatabase();
    const session = await mongoose.startSession();
    let completed: PreAuthChallengeInput | null = null;
    const rollback = new Error("MFA challenge could not be completed.");
    try {
      await session.withTransaction(async () => {
        completed = null;
        const challenge = await PreAuthChallenge.findOneAndUpdate(
          {
            tokenHash,
            expiresAt: { $gt: now },
            consumedAt: { $exists: false },
            attempts: { $lt: 5 },
            sessionVersion,
          },
          { $set: { consumedAt: now } },
          { returnDocument: "after", session },
        )
          .select("+tokenHash")
          .lean()
          .exec();
        if (!challenge) return;

        const userFilter = {
          _id: challenge.userId,
          status: "active",
          sessionVersion,
          mfaEnabledAt: { $exists: true },
          ...( "totpCounter" in factor
            ? {
                $or: [
                  { mfaLastTotpCounter: { $lt: factor.totpCounter } },
                  { mfaLastTotpCounter: { $exists: false } },
                ],
              }
            : { mfaRecoveryCodeHashes: factor.recoveryHash }),
        };
        const update = "totpCounter" in factor
          ? { $set: { mfaLastTotpCounter: factor.totpCounter } }
          : { $pull: { mfaRecoveryCodeHashes: factor.recoveryHash } };
        const consumedFactor = await User.updateOne(userFilter as never, update as never, { session });
        if (consumedFactor.modifiedCount !== 1) throw rollback;
        completed = normalizeChallenge(challenge);
      });
      return completed as PreAuthChallengeInput | null;
    } catch (error) {
      if (error === rollback) return null;
      throw error;
    } finally {
      await session.endSession();
    }
  },
  async loadChallengeForLogin(tokenHash: string) {
    const challenge = normalizeChallenge(await PreAuthChallenge.findOne({ tokenHash })
      .select("+tokenHash")
      .lean()
      .exec());
    if (!challenge) return null;

    const user = await User.findOne({ _id: challenge.userId, status: "active" })
      .select(
        "+mfaSecret.iv +mfaSecret.ciphertext +mfaSecret.authTag +mfaEnabledAt +mfaLastTotpCounter +mfaRecoveryCodeHashes",
      )
      .lean()
      .exec();
    if (!user) return null;
    const isPlatformSuperAdmin = user.platformRole === "platform_super_admin";
    const hasActiveMembership =
      isPlatformSuperAdmin ||
      Boolean(await OrganizationMembership.exists({ userId: user._id, status: "active" })) ||
      (await hasActiveAccess(user._id.toString()));
    return {
      challenge,
      account: {
        id: user._id.toString(),
        name: user.name,
        email: user.email,
        platformRole: user.platformRole ?? null,
        status: user.status,
        hasActiveMembership,
        sessionVersion: user.sessionVersion ?? 0,
        mfaRequired: Boolean(user.mfaEnabledAt && user.mfaSecret?.ciphertext),
        enrollmentRequired: Boolean(user.mfaEnrollmentRequired),
        mfaSecret:
          user.mfaSecret?.iv && user.mfaSecret.ciphertext && user.mfaSecret.authTag
            ? {
                iv: user.mfaSecret.iv,
                ciphertext: user.mfaSecret.ciphertext,
                authTag: user.mfaSecret.authTag,
              }
            : undefined,
        mfaLastTotpCounter: user.mfaLastTotpCounter,
        recoveryCodeHashes: user.mfaRecoveryCodeHashes ?? [],
      },
    };
  },
};
