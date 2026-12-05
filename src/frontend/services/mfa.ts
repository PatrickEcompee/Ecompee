import { apiRequest } from "@/frontend/lib/api-client";
import { apiRoutes } from "@/shared/routes/api";

export type MfaStatus = {
  enabled: boolean;
  enabledAt: string | null;
  recoveryCodesRemaining: number;
  enrollmentRequired: boolean;
};

export function getMfaStatus() {
  return apiRequest<MfaStatus>(apiRoutes.user.mfa.status);
}

export function beginMfaEnrollment(input: { currentPassword: string }) {
  return apiRequest<{ secret: string; otpauthUri: string; expiresAt: string }>(
    apiRoutes.user.mfa.enrollment,
    { method: "POST", body: JSON.stringify(input) },
  );
}

export function confirmMfaEnrollment(input: { token: string }) {
  return apiRequest<{ recoveryCodes: string[] }>(apiRoutes.user.mfa.confirmEnrollment, {
    method: "POST",
    body: JSON.stringify(input),
  });
}

export function regenerateMfaRecoveryCodes(input: {
  currentPassword: string;
  tokenOrRecoveryCode: string;
}) {
  return apiRequest<{ recoveryCodes: string[] }>(apiRoutes.user.mfa.recoveryCodes, {
    method: "POST",
    body: JSON.stringify(input),
  });
}

export function disableMfa(input: { currentPassword: string; tokenOrRecoveryCode: string }) {
  return apiRequest<{ message: string }>(apiRoutes.user.mfa.disableMfa, {
    method: "POST",
    body: JSON.stringify(input),
  });
}

export function resetCompanyAdminMfa(input: {
  email: string;
  verificationReference: string;
  reason: string;
  ownerContactVerified: true;
}) {
  return apiRequest<{ message: string }>(apiRoutes.admin.userMfaReset, {
    method: "POST",
    body: JSON.stringify(input),
  });
}
