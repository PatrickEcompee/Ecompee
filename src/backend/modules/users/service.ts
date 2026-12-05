import "server-only";

import { requireSession } from "@/backend/auth/session";
import { hashPassword, verifyPassword } from "@/backend/security/passwords";
import { generateTotpEnrollment, verifyTotp } from "@/backend/security/totp";
import { encryptMfaSecret, decryptMfaSecret } from "@/backend/security/mfa-encryption";
import { createRecoveryCodes, verifyRecoveryCode } from "@/backend/security/recovery-codes";
import {
  clearMfaManagementAttempts,
  reserveMfaManagementAttempt as reserveMfaManagementAttemptForEmail,
} from "@/backend/auth/pre-auth-repository";
import { writeSecurityAuditEvent } from "@/backend/modules/security/repository";
import {
  activateMfaByUserId,
  disableMfaWithFactorByUserId,
  getMfaEligibilityMembershipsByUserId,
  getMfaSecurityByUserId,
  getMfaStatusByUserId,
  getPasswordHashByUserId,
  getProfileByUserId,
  replaceMfaRecoveryCodesWithFactorByUserId,
  startMfaEnrollmentByUserId,
  updatePasswordByUserId,
  updateProfileByUserId,
  type UserProfile,
} from "@/backend/modules/users/repository";

export type MfaActor = { id: string; platformRole: "platform_super_admin" | null } | null;
export type MfaEligibilityMembership = {
  organizationId: string;
  ownerUserId: string | null;
  role: string;
  status: string;
};

export function resolveMfaEligibility(actor: MfaActor, memberships: MfaEligibilityMembership[]) {
  if (!actor) return { eligible: false, organizationId: null };
  if (actor.platformRole === "platform_super_admin") {
    return { eligible: true, organizationId: null };
  }

  const ownedMembership = memberships.find(
    (membership) =>
      membership.status === "active" &&
      membership.role === "contractor_admin" &&
      membership.ownerUserId === actor.id,
  );
  return ownedMembership
    ? { eligible: true, organizationId: ownedMembership.organizationId }
    : { eligible: false, organizationId: null };
}

export class UserMfaServiceError extends Error {
  constructor(
    public readonly reason:
      | "unauthenticated"
      | "forbidden"
      | "account_unavailable"
      | "invalid_current_password"
      | "invalid_factor"
      | "already_enabled"
      | "setup_unavailable"
      | "setup_expired"
      | "rate_limited",
  ) {
    super("The account security operation could not be completed.");
  }
}

async function getEligibleMfaActor() {
  const auth = await requireSession({ allowMfaSetup: true });
  if (!auth.authenticated) throw new UserMfaServiceError("unauthenticated");
  const memberships = await getMfaEligibilityMembershipsByUserId(auth.user.id);
  const eligibility = resolveMfaEligibility(
    { id: auth.user.id, platformRole: auth.user.platformRole },
    memberships,
  );
  if (!eligibility.eligible) throw new UserMfaServiceError("forbidden");
  return {
    userId: auth.user.id,
    email: auth.user.email,
    organizationId: eligibility.organizationId,
  };
}

async function reserveMfaManagementAttempt(email: string) {
  if (!(await reserveMfaManagementAttemptForEmail(email, new Date()))) {
    throw new UserMfaServiceError("rate_limited");
  }
}

export async function getMyMfaStatus() {
  const actor = await getEligibleMfaActor();
  const status = await getMfaStatusByUserId(actor.userId);
  if (!status) throw new UserMfaServiceError("account_unavailable");
  return status;
}

export async function beginMyMfaEnrollment(input: { currentPassword: string }) {
  const actor = await getEligibleMfaActor();
  await reserveMfaManagementAttempt(actor.email);
  const account = await getMfaSecurityByUserId(actor.userId);
  if (!account?.passwordHash) throw new UserMfaServiceError("account_unavailable");
  if (!(await verifyPassword(input.currentPassword, account.passwordHash))) {
    throw new UserMfaServiceError("invalid_current_password");
  }
  if (account.mfaEnabledAt) throw new UserMfaServiceError("already_enabled");

  const enrollment = generateTotpEnrollment(actor.email);
  const pendingSecret = encryptMfaSecret(enrollment.secret);
  const expiresAt = new Date(Date.now() + 10 * 60_000);
  if (!(await startMfaEnrollmentByUserId(actor.userId, pendingSecret, expiresAt))) {
    throw new UserMfaServiceError("setup_unavailable");
  }
  await writeSecurityAuditEvent({
    actorUserId: actor.userId,
    targetUserId: actor.userId,
    organizationId: actor.organizationId ?? undefined,
    action: "mfa.enrollment_started",
  });
  await clearMfaManagementAttempts(actor.email);
  return { secret: enrollment.secret, otpauthUri: enrollment.otpauthUri, expiresAt };
}

export async function confirmMyMfaEnrollment(input: { token: string }) {
  const actor = await getEligibleMfaActor();
  await reserveMfaManagementAttempt(actor.email);
  const account = await getMfaSecurityByUserId(actor.userId);
  if (!account) throw new UserMfaServiceError("account_unavailable");
  const pending = account.mfaPendingSecret;
  if (!pending?.iv || !pending.ciphertext || !pending.authTag || !account.mfaPendingExpiresAt) {
    throw new UserMfaServiceError("setup_unavailable");
  }
  const now = new Date();
  if (account.mfaPendingExpiresAt <= now) throw new UserMfaServiceError("setup_expired");
  let secret: string;
  try {
    secret = decryptMfaSecret({
      iv: pending.iv,
      ciphertext: pending.ciphertext,
      authTag: pending.authTag,
    });
  } catch {
    throw new UserMfaServiceError("setup_unavailable");
  }
  const counter = verifyTotp(secret, input.token, now);
  if (counter === null) throw new UserMfaServiceError("invalid_factor");

  const recovery = createRecoveryCodes();
  const activated = await activateMfaByUserId({
    userId: actor.userId,
    pendingSecret: { iv: pending.iv, ciphertext: pending.ciphertext, authTag: pending.authTag },
    activeSecret: { iv: pending.iv, ciphertext: pending.ciphertext, authTag: pending.authTag },
    recoveryCodeHashes: recovery.hashes,
    counter,
    now,
  });
  if (!activated) throw new UserMfaServiceError("setup_unavailable");
  await writeSecurityAuditEvent({
    actorUserId: actor.userId,
    targetUserId: actor.userId,
    organizationId: actor.organizationId ?? undefined,
    action: "mfa.enabled",
  });
  await clearMfaManagementAttempts(actor.email);
  return { recoveryCodes: recovery.codes };
}

async function verifyCurrentMfaFactor(
  actorId: string,
  tokenOrRecoveryCode: string,
  now: Date,
): Promise<{ totpCounter: number } | { recoveryHash: string }> {
  const account = await getMfaSecurityByUserId(actorId);
  if (!account?.mfaEnabledAt) throw new UserMfaServiceError("setup_unavailable");
  if (
    /^\d{6}$/.test(tokenOrRecoveryCode) &&
    account.mfaSecret?.iv &&
    account.mfaSecret.ciphertext &&
    account.mfaSecret.authTag
  ) {
    let secret: string;
    try {
      secret = decryptMfaSecret({
        iv: account.mfaSecret.iv,
        ciphertext: account.mfaSecret.ciphertext,
        authTag: account.mfaSecret.authTag,
      });
    } catch {
      throw new UserMfaServiceError("invalid_factor");
    }
    const counter = verifyTotp(secret, tokenOrRecoveryCode, now);
    if (counter === null || counter <= (account.mfaLastTotpCounter ?? -1)) {
      throw new UserMfaServiceError("invalid_factor");
    }
    return { totpCounter: counter };
  }

  const matchingHash = verifyRecoveryCode(tokenOrRecoveryCode, account.mfaRecoveryCodeHashes ?? []);
  if (!matchingHash) throw new UserMfaServiceError("invalid_factor");
  return { recoveryHash: matchingHash };
}

export async function regenerateMyMfaRecoveryCodes(input: {
  currentPassword: string;
  tokenOrRecoveryCode: string;
}) {
  const actor = await getEligibleMfaActor();
  await reserveMfaManagementAttempt(actor.email);
  const account = await getMfaSecurityByUserId(actor.userId);
  if (!account?.passwordHash) throw new UserMfaServiceError("account_unavailable");
  if (!(await verifyPassword(input.currentPassword, account.passwordHash))) {
    throw new UserMfaServiceError("invalid_current_password");
  }
  const factor = await verifyCurrentMfaFactor(actor.userId, input.tokenOrRecoveryCode, new Date());
  const recovery = createRecoveryCodes();
  if (!(await replaceMfaRecoveryCodesWithFactorByUserId({
    userId: actor.userId,
    sessionVersion: account.sessionVersion,
    hashes: recovery.hashes,
    factor,
  }))) {
    throw new UserMfaServiceError("setup_unavailable");
  }
  await writeSecurityAuditEvent({
    actorUserId: actor.userId,
    targetUserId: actor.userId,
    organizationId: actor.organizationId ?? undefined,
    action: "mfa.recovery_codes_regenerated",
  });
  await clearMfaManagementAttempts(actor.email);
  return { recoveryCodes: recovery.codes };
}

export async function disableMyMfa(input: {
  currentPassword: string;
  tokenOrRecoveryCode: string;
}) {
  const actor = await getEligibleMfaActor();
  await reserveMfaManagementAttempt(actor.email);
  const account = await getMfaSecurityByUserId(actor.userId);
  if (!account?.passwordHash) throw new UserMfaServiceError("account_unavailable");
  if (!(await verifyPassword(input.currentPassword, account.passwordHash))) {
    throw new UserMfaServiceError("invalid_current_password");
  }
  const factor = await verifyCurrentMfaFactor(actor.userId, input.tokenOrRecoveryCode, new Date());
  if (!(await disableMfaWithFactorByUserId({
    userId: actor.userId,
    sessionVersion: account.sessionVersion,
    factor,
  }))) throw new UserMfaServiceError("setup_unavailable");
  await writeSecurityAuditEvent({
    actorUserId: actor.userId,
    targetUserId: actor.userId,
    organizationId: actor.organizationId ?? undefined,
    action: "mfa.disabled",
  });
  await clearMfaManagementAttempts(actor.email);
}

export class UserProfileServiceError extends Error {
  constructor(
    public readonly reason:
      | "unauthenticated"
      | "account_unavailable"
      | "invalid_current_password"
      | "password_changed_elsewhere",
  ) {
    super("The profile operation could not be completed.");
  }
}

async function getActorId(): Promise<string> {
  const auth = await requireSession();
  if (!auth.authenticated) throw new UserProfileServiceError("unauthenticated");
  return auth.user.id;
}

export async function getMyProfile(): Promise<UserProfile> {
  const profile = await getProfileByUserId(await getActorId());
  if (!profile) throw new UserProfileServiceError("account_unavailable");
  return profile;
}

export async function updateMyProfile(
  input: Pick<UserProfile, "name" | "jobTitle" | "contactNumber">,
): Promise<UserProfile> {
  const profile = await updateProfileByUserId(await getActorId(), input);
  if (!profile) throw new UserProfileServiceError("account_unavailable");
  return profile;
}

export async function changeMyPassword(input: {
  currentPassword: string;
  newPassword: string;
}): Promise<void> {
  const userId = await getActorId();
  const currentPasswordHash = await getPasswordHashByUserId(userId);
  if (!currentPasswordHash) throw new UserProfileServiceError("account_unavailable");
  if (!(await verifyPassword(input.currentPassword, currentPasswordHash))) {
    throw new UserProfileServiceError("invalid_current_password");
  }

  const newPasswordHash = await hashPassword(input.newPassword);
  const updated = await updatePasswordByUserId(userId, currentPasswordHash, newPasswordHash);
  if (!updated) throw new UserProfileServiceError("password_changed_elsewhere");
}
