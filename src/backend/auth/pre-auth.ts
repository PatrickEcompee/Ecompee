import "server-only";

import { createHash, createHmac, randomBytes } from "node:crypto";
import { credentialsSchema } from "@/shared/validations/auth";
import { decryptMfaSecret, type EncryptedMfaSecret } from "@/backend/security/mfa-encryption";
import { verifyRecoveryCode } from "@/backend/security/recovery-codes";
import { verifyTotp } from "@/backend/security/totp";

export const PRE_AUTH_LIFETIME_MS = 5 * 60_000;
export const PRE_AUTH_MAX_ATTEMPTS = 5;
export const PASSWORD_FAILURE_WINDOW_MS = 15 * 60_000;
export const PASSWORD_FAILURE_LIMIT = 5;

export function canAccessMfaEnrollmentSession(
  mfaEnrollmentRequired: boolean,
  allowMfaSetup = false,
) {
  return !mfaEnrollmentRequired || allowMfaSetup;
}

export type PreAuthAccount = {
  id: string;
  email: string;
  passwordHash: string;
  status: "active" | "disabled";
  hasActiveMembership: boolean;
  sessionVersion: number;
  mfaRequired: boolean;
  enrollmentRequired: boolean;
};

export type PreAuthChallenge = {
  tokenHash: string;
  userId: string;
  sessionVersion: number;
  mfaRequired: boolean;
  enrollmentRequired: boolean;
  expiresAt: Date;
  attempts: number;
  consumedAt?: Date;
};

export interface PreAuthRepository {
  findAccount(email: string): Promise<PreAuthAccount | null>;
  reservePasswordAttempt(accountKey: string, now: Date): Promise<boolean>;
  clearPasswordAttempts(accountKey: string): Promise<void>;
  createChallenge(challenge: PreAuthChallenge): Promise<void>;
  findChallenge(tokenHash: string): Promise<PreAuthChallenge | null>;
  recordChallengeFailure(tokenHash: string, now: Date): Promise<boolean>;
  consumeChallenge(
    tokenHash: string,
    now: Date,
    sessionVersion: number,
  ): Promise<PreAuthChallenge | null>;
  issueToken(): string;
  hashToken(token: string): string;
  rateLimitKey(email: string): string;
}

export type PreAuthLoginAccount = {
  id: string;
  name: string;
  email: string;
  platformRole: "platform_super_admin" | null;
  status: "active" | "disabled";
  hasActiveMembership: boolean;
  sessionVersion: number;
  mfaRequired: boolean;
  enrollmentRequired: boolean;
  mfaSecret?: EncryptedMfaSecret;
  mfaLastTotpCounter?: number;
  recoveryCodeHashes: string[];
};

export type PreAuthLoginRecord = { challenge: PreAuthChallenge; account: PreAuthLoginAccount };

export interface PreAuthLoginRepository {
  loadChallengeForLogin(tokenHash: string): Promise<PreAuthLoginRecord | null>;
  recordChallengeFailure(tokenHash: string, now: Date): Promise<boolean>;
  consumeChallenge(
    tokenHash: string,
    now: Date,
    sessionVersion: number,
  ): Promise<PreAuthChallenge | null>;
  completeMfaChallenge(
    tokenHash: string,
    now: Date,
    sessionVersion: number,
    factor: { totpCounter: number } | { recoveryHash: string },
  ): Promise<PreAuthChallenge | null>;
  reserveMfaFactorAttempt(accountKey: string, now: Date): Promise<boolean>;
  clearMfaFactorAttempts(accountKey: string): Promise<void>;
  mfaRateLimitKey(email: string): string;
  hashToken(token: string): string;
}

type LoginCompletionOptions = { now?: () => Date };

type PreAuthOptions = {
  now?: () => Date;
  verifyPassword: (password: string, passwordHash: string) => Promise<boolean>;
};

export function createPreAuthService(repository: PreAuthRepository, options: PreAuthOptions) {
  const now = options.now ?? (() => new Date());

  return {
    async beginLogin(input: unknown) {
      const parsed = credentialsSchema.safeParse(input);
      if (!parsed.success) return { ok: false as const };

      const currentTime = now();
      const accountKey = repository.rateLimitKey(parsed.data.email);
      if (!(await repository.reservePasswordAttempt(accountKey, currentTime))) {
        return { ok: false as const };
      }

      const account = await repository.findAccount(parsed.data.email);
      if (
        !account ||
        account.status !== "active" ||
        !account.hasActiveMembership ||
        !(await options.verifyPassword(parsed.data.password, account.passwordHash))
      ) {
        return { ok: false as const };
      }

      await repository.clearPasswordAttempts(accountKey);
      const challengeToken = repository.issueToken();
      await repository.createChallenge({
        tokenHash: repository.hashToken(challengeToken),
        userId: account.id,
        sessionVersion: account.sessionVersion,
        mfaRequired: account.mfaRequired,
        enrollmentRequired: account.enrollmentRequired,
        expiresAt: new Date(currentTime.getTime() + PRE_AUTH_LIFETIME_MS),
        attempts: 0,
      });

      return {
        ok: true as const,
        challengeToken,
        mfaRequired: account.mfaRequired,
        enrollmentRequired: account.enrollmentRequired,
      };
    },

    async recordChallengeFailure(token: string) {
      return repository.recordChallengeFailure(repository.hashToken(token), now());
    },

    async consumeChallenge(token: string, sessionVersion: number) {
      return repository.consumeChallenge(repository.hashToken(token), now(), sessionVersion);
    },
  };
}

export function createLoginCompletionService(
  repository: PreAuthLoginRepository,
  options: LoginCompletionOptions = {},
) {
  const now = options.now ?? (() => new Date());

  return {
    async complete(token: string, factor: { totpCode?: string; recoveryCode?: string }) {
      const currentTime = now();
      const tokenHash = repository.hashToken(token);
      const record = await repository.loadChallengeForLogin(tokenHash);
      if (!record) return null;

      const { challenge, account } = record;
      if (
        account.status !== "active" ||
        !account.hasActiveMembership ||
        challenge.userId !== account.id ||
        challenge.sessionVersion !== account.sessionVersion ||
        challenge.expiresAt <= currentTime ||
        challenge.consumedAt ||
        challenge.attempts >= PRE_AUTH_MAX_ATTEMPTS ||
        challenge.mfaRequired !== account.mfaRequired ||
        challenge.enrollmentRequired !== account.enrollmentRequired
      ) {
        return null;
      }

      let verifiedFactor: { totpCounter: number } | { recoveryHash: string } | null = null;
      if (account.mfaRequired) {
        const factorRateLimitKey = repository.mfaRateLimitKey(account.email);
        if (!(await repository.reserveMfaFactorAttempt(factorRateLimitKey, currentTime)))
          return null;

        if (Boolean(factor.totpCode) === Boolean(factor.recoveryCode)) {
          await repository.recordChallengeFailure(tokenHash, currentTime);
          return null;
        }

        if (factor.totpCode && account.mfaSecret) {
          let secret: string;
          try {
            secret = decryptMfaSecret(account.mfaSecret);
          } catch {
            return null;
          }
          const counter = verifyTotp(secret, factor.totpCode, currentTime);
          if (counter === null || counter <= (account.mfaLastTotpCounter ?? -1)) {
            await repository.recordChallengeFailure(tokenHash, currentTime);
            return null;
          }
          verifiedFactor = { totpCounter: counter };
        } else if (factor.recoveryCode) {
          const matchingHash = verifyRecoveryCode(factor.recoveryCode, account.recoveryCodeHashes);
          if (!matchingHash) {
            await repository.recordChallengeFailure(tokenHash, currentTime);
            return null;
          }
          verifiedFactor = { recoveryHash: matchingHash };
        } else {
          await repository.recordChallengeFailure(tokenHash, currentTime);
          return null;
        }
      } else if (factor.totpCode || factor.recoveryCode) {
        return null;
      }

      const consumed = account.mfaRequired && verifiedFactor
        ? await repository.completeMfaChallenge(
            tokenHash,
            currentTime,
            account.sessionVersion,
            verifiedFactor,
          )
        : await repository.consumeChallenge(tokenHash, currentTime, account.sessionVersion);
      if (!consumed) return null;
      if (account.mfaRequired) {
        await repository.clearMfaFactorAttempts(repository.mfaRateLimitKey(account.email));
      }

      return {
        id: account.id,
        name: account.name,
        email: account.email,
        platformRole: account.platformRole,
        sessionVersion: account.sessionVersion,
        mfaEnrollmentRequired: account.enrollmentRequired,
      };
    },
  };
}

export function createPreAuthRepositoryCrypto() {
  return {
    issueToken: () => randomBytes(32).toString("base64url"),
    hashToken: (token: string) => createHash("sha256").update(token).digest("hex"),
    rateLimitKey: (email: string) => {
      const secret = process.env.AUTH_SECRET;
      if (!secret) throw new Error("Authentication is not configured.");
      return createHmac("sha256", secret)
        .update(`login:${email.trim().toLowerCase()}`)
        .digest("hex");
    },
    mfaRateLimitKey: (email: string) => {
      const secret = process.env.AUTH_SECRET;
      if (!secret) throw new Error("Authentication is not configured.");
      return createHmac("sha256", secret).update(`mfa:${email.trim().toLowerCase()}`).digest("hex");
    },
  };
}
