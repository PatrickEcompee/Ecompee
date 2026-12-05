import { describe, expect, it } from "vitest";
import {
  createPreAuthService,
  canAccessMfaEnrollmentSession,
  type PreAuthAccount,
  type PreAuthRepository,
  type PreAuthChallenge,
} from "@/backend/auth/pre-auth";

const validAccount: PreAuthAccount = {
  id: "user-1",
  email: "admin@example.com",
  passwordHash: "valid-password",
  status: "active",
  hasActiveMembership: true,
  sessionVersion: 3,
  mfaRequired: false,
  enrollmentRequired: false,
};

function makeService(
  account: PreAuthAccount | null = validAccount,
  now = new Date("2026-12-04T10:00:00Z"),
) {
  const attempts = new Map<string, number[]>();
  const challenges = new Map<string, PreAuthChallenge & { account: PreAuthAccount }>();
  let nextToken = 0;
  const repository: PreAuthRepository = {
    findAccount: async () => account,
    reservePasswordAttempt: async (key, at) => {
      const recent = (attempts.get(key) ?? []).filter((time) => time > at.getTime() - 15 * 60_000);
      if (recent.length >= 5) return false;
      recent.push(at.getTime());
      attempts.set(key, recent);
      return true;
    },
    clearPasswordAttempts: async (key) => {
      attempts.delete(key);
    },
    createChallenge: async (challenge) => {
      challenges.set(challenge.tokenHash, { ...challenge, account: account! });
    },
    findChallenge: async (tokenHash) => challenges.get(tokenHash) ?? null,
    recordChallengeFailure: async (tokenHash, at) => {
      const current = challenges.get(tokenHash);
      if (!current || current.expiresAt <= at || current.consumedAt || current.attempts >= 5)
        return false;
      current.attempts += 1;
      return true;
    },
    consumeChallenge: async (tokenHash, at, sessionVersion) => {
      const current = challenges.get(tokenHash);
      if (
        !current ||
        current.expiresAt <= at ||
        current.consumedAt ||
        current.attempts >= 5 ||
        current.account.sessionVersion !== sessionVersion
      )
        return null;
      current.consumedAt = at;
      return current;
    },
    issueToken: () => `challenge-${++nextToken}`,
    hashToken: (token) => `hash:${token}`,
    rateLimitKey: (email) => `account:${email}`,
  };
  return {
    service: createPreAuthService(repository, {
      now: () => now,
      verifyPassword: async (password, hash) => password === hash,
    }),
    attempts,
    challenges,
  };
}

describe("pre-auth login", () => {
  it("holds reset accounts in setup until the setup-only session is allowed", () => {
    expect(canAccessMfaEnrollmentSession(true)).toBe(false);
    expect(canAccessMfaEnrollmentSession(true, true)).toBe(true);
    expect(canAccessMfaEnrollmentSession(false)).toBe(true);
  });

  it("does not issue a challenge for an incorrect password", async () => {
    const { service, challenges } = makeService();
    await expect(
      service.beginLogin({ email: "admin@example.com", password: "wrong-password" }),
    ).resolves.toEqual({ ok: false });
    expect(challenges.size).toBe(0);
  });

  it("does not issue a challenge for disabled users or inactive memberships", async () => {
    const disabled = makeService({ ...validAccount, status: "disabled" });
    const inactive = makeService({ ...validAccount, hasActiveMembership: false });
    await expect(
      disabled.service.beginLogin({
        email: validAccount.email,
        password: validAccount.passwordHash,
      }),
    ).resolves.toEqual({ ok: false });
    await expect(
      inactive.service.beginLogin({
        email: validAccount.email,
        password: validAccount.passwordHash,
      }),
    ).resolves.toEqual({ ok: false });
    expect(disabled.challenges.size + inactive.challenges.size).toBe(0);
  });

  it("limits five failed password attempts per account and clears the limit after success", async () => {
    const { service } = makeService();
    for (let attempt = 0; attempt < 4; attempt += 1) {
      await service.beginLogin({ email: validAccount.email, password: "wrong" });
    }
    await expect(
      service.beginLogin({ email: validAccount.email, password: validAccount.passwordHash }),
    ).resolves.toMatchObject({ ok: true });
    for (let attempt = 0; attempt < 5; attempt += 1) {
      await service.beginLogin({ email: validAccount.email, password: "wrong" });
    }
    await expect(
      service.beginLogin({ email: validAccount.email, password: validAccount.passwordHash }),
    ).resolves.toEqual({ ok: false });
  });

  it("returns only post-password MFA and enrollment requirements", async () => {
    const mfa = makeService({ ...validAccount, mfaRequired: true });
    const setup = makeService({ ...validAccount, enrollmentRequired: true });
    await expect(
      mfa.service.beginLogin({ email: validAccount.email, password: validAccount.passwordHash }),
    ).resolves.toMatchObject({ ok: true, mfaRequired: true, enrollmentRequired: false });
    await expect(
      setup.service.beginLogin({ email: validAccount.email, password: validAccount.passwordHash }),
    ).resolves.toMatchObject({ ok: true, mfaRequired: false, enrollmentRequired: true });
  });

  it("rejects expired, over-attempted, replayed and stale-session challenges", async () => {
    const { service, challenges } = makeService();
    const login = await service.beginLogin({
      email: validAccount.email,
      password: validAccount.passwordHash,
    });
    expect(login.ok).toBe(true);
    if (!login.ok) return;
    const tokenHash = `hash:${login.challengeToken}`;
    const challenge = challenges.get(tokenHash)!;
    challenge.expiresAt = new Date("2026-12-04T09:59:00Z");
    await expect(
      service.consumeChallenge(login.challengeToken, validAccount.sessionVersion),
    ).resolves.toBeNull();

    challenge.expiresAt = new Date("2026-12-04T10:05:00Z");
    for (let attempt = 0; attempt < 5; attempt += 1) {
      expect(await service.recordChallengeFailure(login.challengeToken)).toBe(true);
    }
    expect(await service.recordChallengeFailure(login.challengeToken)).toBe(false);
    expect(await service.consumeChallenge(login.challengeToken, 2)).toBeNull();
    expect(
      await service.consumeChallenge(login.challengeToken, validAccount.sessionVersion),
    ).toBeNull();
    expect(
      await service.consumeChallenge(login.challengeToken, validAccount.sessionVersion),
    ).toBeNull();
  });
});
