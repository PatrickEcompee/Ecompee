import { describe, expect, it, vi } from "vitest";

vi.mock("@/backend/modules/users/models/user", () => ({
  User: { updateOne: vi.fn() },
}));
import { TOTP, Secret } from "otpauth";
import { encryptMfaSecret } from "@/backend/security/mfa-encryption";
import { createRecoveryCodes } from "@/backend/security/recovery-codes";
import { createLoginCompletionService, type PreAuthLoginRepository } from "@/backend/auth/pre-auth";
import { disableMfaWithFactorByUserId } from "@/backend/modules/users/repository";
import { User } from "@/backend/modules/users/models/user";

describe("MFA challenge verification", () => {
  it("requires a valid TOTP before completing an enabled MFA challenge", async () => {
    const originalKey = process.env.MFA_ENCRYPTION_KEY;
    process.env.MFA_ENCRYPTION_KEY = Buffer.alloc(32, 4).toString("base64");
    const secret = new Secret({ size: 20 }).base32;
    const encrypted = encryptMfaSecret(secret);
    const now = new Date("2026-12-04T10:00:00Z");
    let attempts = 0;
    let consumed = false;
    let lastCounter = -1;
    let challengeId = "ticket";
    let accountSessionVersion = 2;
    const repository: PreAuthLoginRepository = {
      loadChallengeForLogin: async () => ({
        challenge: {
          tokenHash: challengeId,
          userId: "user-1",
          sessionVersion: 2,
          mfaRequired: true,
          enrollmentRequired: false,
          expiresAt: new Date(now.getTime() + 60_000),
          attempts,
          ...(consumed ? { consumedAt: now } : {}),
        },
        account: {
          id: "user-1",
          name: "Owner",
          email: "owner@example.com",
          platformRole: null,
          status: "active",
          hasActiveMembership: true,
          sessionVersion: accountSessionVersion,
          mfaRequired: true,
          enrollmentRequired: false,
          mfaSecret: encrypted,
          mfaLastTotpCounter: lastCounter,
          recoveryCodeHashes: [],
        },
      }),
      recordChallengeFailure: async (hash) => {
        if (hash !== challengeId || attempts >= 5 || consumed) return false;
        attempts += 1;
        return true;
      },
      consumeChallenge: async (hash, _at, version) => {
        if (hash !== challengeId || consumed || version !== 2) return null;
        consumed = true;
        return {
          tokenHash: hash,
          userId: "user-1",
          sessionVersion: 2,
          mfaRequired: true,
          enrollmentRequired: false,
          expiresAt: new Date(now.getTime() + 60_000),
          attempts,
        };
      },
      completeMfaChallenge: async (hash, at, version, factor) => {
        if (hash !== challengeId || consumed || version !== 2) return null;
        if ("totpCounter" in factor) {
          if (factor.totpCounter <= lastCounter) return null;
          lastCounter = factor.totpCounter;
        }
        consumed = true;
        return {
          tokenHash: hash,
          userId: "user-1",
          sessionVersion: 2,
          mfaRequired: true,
          enrollmentRequired: false,
          expiresAt: new Date(at.getTime() + 60_000),
          attempts,
        };
      },
      reserveMfaFactorAttempt: async () => true,
      clearMfaFactorAttempts: async () => undefined,
      mfaRateLimitKey: () => "mfa-user-1",
      hashToken: (token) => token,
    };
    const service = createLoginCompletionService(repository, { now: () => now });
    const result = await service.complete(challengeId, { totpCode: "000000" });
    expect(result).toBeNull();
    const token = new TOTP({ secret, digits: 6, period: 30 }).generate({
      timestamp: now.getTime(),
    });
    const concurrent = await Promise.all([
      service.complete(challengeId, { totpCode: token }),
      service.complete(challengeId, { totpCode: token }),
    ]);
    expect(concurrent.filter(Boolean)).toHaveLength(1);
    challengeId = "ticket-replay";
    consumed = false;
    attempts = 0;
    await expect(service.complete(challengeId, { totpCode: token })).resolves.toBeNull();
    challengeId = "ticket-stale";
    accountSessionVersion = 3;
    await expect(service.complete(challengeId, { totpCode: token })).resolves.toBeNull();
    challengeId = "ticket-limit";
    accountSessionVersion = 2;
    attempts = 0;
    for (let attempt = 0; attempt < 5; attempt += 1) {
      await service.complete(challengeId, { totpCode: "000000" });
    }
    expect(attempts).toBe(5);
    await service.complete(challengeId, { totpCode: "000000" });
    expect(attempts).toBe(5);
    if (originalKey === undefined) delete process.env.MFA_ENCRYPTION_KEY;
    else process.env.MFA_ENCRYPTION_KEY = originalKey;
  });

  it("consumes a recovery code once and blocks replay", async () => {
    const { codes, hashes } = createRecoveryCodes();
    let remaining = [...hashes];
    let consumed = false;
    let challengeId = "ticket-recovery-1";
    const now = new Date("2026-12-04T10:00:00Z");
    const repository: PreAuthLoginRepository = {
      loadChallengeForLogin: async () => ({
        challenge: {
          tokenHash: challengeId,
          userId: "user-1",
          sessionVersion: 2,
          mfaRequired: true,
          enrollmentRequired: false,
          expiresAt: new Date(now.getTime() + 60_000),
          attempts: 0,
          ...(consumed ? { consumedAt: now } : {}),
        },
        account: {
          id: "user-1",
          name: "Owner",
          email: "owner@example.com",
          platformRole: null,
          status: "active",
          hasActiveMembership: true,
          sessionVersion: 2,
          mfaRequired: true,
          enrollmentRequired: false,
          recoveryCodeHashes: remaining,
        },
      }),
      recordChallengeFailure: async () => true,
      consumeChallenge: async () => {
        if (consumed) return null;
        consumed = true;
        return {
          tokenHash: challengeId,
          userId: "user-1",
          sessionVersion: 2,
          mfaRequired: true,
          enrollmentRequired: false,
          expiresAt: new Date(now.getTime() + 60_000),
          attempts: 1,
        };
      },
      completeMfaChallenge: async (hash, at, version, factor) => {
        if (consumed || version !== 2 || !("recoveryHash" in factor)) return null;
        if (!remaining.includes(factor.recoveryHash)) return null;
        remaining = remaining.filter((candidate) => candidate !== factor.recoveryHash);
        consumed = true;
        return {
          tokenHash: hash,
          userId: "user-1",
          sessionVersion: 2,
          mfaRequired: true,
          enrollmentRequired: false,
          expiresAt: new Date(at.getTime() + 60_000),
          attempts: 0,
        };
      },
      reserveMfaFactorAttempt: async () => true,
      clearMfaFactorAttempts: async () => undefined,
      mfaRateLimitKey: () => "mfa-user-1",
      hashToken: (token) => token,
    };
    const service = createLoginCompletionService(repository, { now: () => now });
    await expect(service.complete(challengeId, { recoveryCode: codes[0] })).resolves.toMatchObject({
      id: "user-1",
    });
    challengeId = "ticket-recovery-2";
    consumed = false;
    await expect(service.complete(challengeId, { recoveryCode: codes[0] })).resolves.toBeNull();
  });

  it("clears factors and invalidates existing sessions when MFA is disabled", async () => {
    vi.mocked(User.updateOne).mockResolvedValueOnce({ modifiedCount: 1 } as never);

    await expect(
      disableMfaWithFactorByUserId({
        userId: "user-1",
        sessionVersion: 2,
        factor: { recoveryHash: "recovery-hash" },
      }),
    ).resolves.toBe(true);

    const [filter, update] = vi.mocked(User.updateOne).mock.calls.at(-1) as unknown as [
      Record<string, unknown>,
      {
      $unset?: Record<string, unknown>;
      $inc?: Record<string, number>;
      },
    ];
    expect(filter.mfaRecoveryCodeHashes).toBe("recovery-hash");
    expect(filter.sessionVersion).toBe(2);
    expect(update.$inc?.sessionVersion).toBe(1);
    expect(Object.keys(update.$unset ?? {})).toEqual(
      expect.arrayContaining([
        "mfaSecret",
        "mfaEnabledAt",
        "mfaLastTotpCounter",
        "mfaPendingSecret",
        "mfaPendingExpiresAt",
        "mfaRecoveryCodeHashes",
      ]),
    );
  });

  it("caps failed MFA attempts across separate pre-auth tickets for the same account", async () => {
    const now = new Date("2026-12-04T10:00:00Z");
    const perTicket = new Map<string, number>();
    let accountAttempts = 0;
    let challengeId = "";
    const repository: PreAuthLoginRepository & {
      reserveMfaFactorAttempt: () => Promise<boolean>;
      clearMfaFactorAttempts: () => Promise<void>;
      mfaRateLimitKey: (email: string) => string;
    } = {
      loadChallengeForLogin: async () => ({
        challenge: {
          tokenHash: challengeId,
          userId: "user-1",
          sessionVersion: 1,
          mfaRequired: true,
          enrollmentRequired: false,
          expiresAt: new Date(now.getTime() + 60_000),
          attempts: perTicket.get(challengeId) ?? 0,
        },
        account: {
          id: "user-1",
          name: "Owner",
          email: "owner@example.com",
          platformRole: null,
          status: "active",
          hasActiveMembership: true,
          sessionVersion: 1,
          mfaRequired: true,
          enrollmentRequired: false,
          recoveryCodeHashes: [],
        },
      }),
      recordChallengeFailure: async (hash) => {
        perTicket.set(hash, (perTicket.get(hash) ?? 0) + 1);
        return true;
      },
      consumeChallenge: async () => null,
      completeMfaChallenge: async () => null,
      hashToken: (token) => token,
      reserveMfaFactorAttempt: async () => {
        if (accountAttempts >= 5) return false;
        accountAttempts += 1;
        return true;
      },
      clearMfaFactorAttempts: async () => {
        accountAttempts = 0;
      },
      mfaRateLimitKey: (email) => email,
    };
    const service = createLoginCompletionService(repository, { now: () => now });

    for (let attempt = 0; attempt < 6; attempt += 1) {
      challengeId = `ticket-${attempt}`;
      await service.complete(challengeId, { recoveryCode: "invalid-recovery-code" });
    }

    expect(accountAttempts).toBe(5);
    expect(perTicket.get("ticket-5") ?? 0).toBe(0);
  });
});
