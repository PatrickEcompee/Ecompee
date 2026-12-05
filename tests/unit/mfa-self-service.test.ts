import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  requireSession: vi.fn(),
  memberships: vi.fn(),
  security: vi.fn(),
  status: vi.fn(),
  startEnrollment: vi.fn(),
  activate: vi.fn(),
  replaceRecovery: vi.fn(),
  disable: vi.fn(),
  verifyPassword: vi.fn(),
  verifyTotp: vi.fn(),
  reserve: vi.fn(),
  clear: vi.fn(),
  audit: vi.fn(),
}));

vi.mock("@/backend/auth/session", () => ({ requireSession: mocks.requireSession }));
vi.mock("@/backend/auth/pre-auth-repository", () => ({
  reserveMfaManagementAttempt: mocks.reserve,
  clearMfaManagementAttempts: mocks.clear,
}));
vi.mock("@/backend/security/passwords", () => ({ verifyPassword: mocks.verifyPassword }));
vi.mock("@/backend/security/totp", () => ({
  generateTotpEnrollment: vi.fn(() => ({ secret: "secret", otpauthUri: "otpauth://test" })),
  verifyTotp: mocks.verifyTotp,
}));
vi.mock("@/backend/security/mfa-encryption", () => ({
  encryptMfaSecret: vi.fn(() => ({ iv: "iv", ciphertext: "cipher", authTag: "tag" })),
  decryptMfaSecret: vi.fn(() => "secret"),
}));
vi.mock("@/backend/security/recovery-codes", () => ({
  createRecoveryCodes: vi.fn(() => ({ codes: ["once"], hashes: ["hash"] })),
  verifyRecoveryCode: vi.fn(() => "recovery-hash"),
}));
vi.mock("@/backend/modules/security/repository", () => ({
  writeSecurityAuditEvent: mocks.audit,
}));
vi.mock("@/backend/modules/users/repository", () => ({
  getMfaEligibilityMembershipsByUserId: mocks.memberships,
  getMfaSecurityByUserId: mocks.security,
  getMfaStatusByUserId: mocks.status,
  startMfaEnrollmentByUserId: mocks.startEnrollment,
  activateMfaByUserId: mocks.activate,
  replaceMfaRecoveryCodesWithFactorByUserId: mocks.replaceRecovery,
  disableMfaWithFactorByUserId: mocks.disable,
}));

import {
  beginMyMfaEnrollment,
  confirmMyMfaEnrollment,
  disableMyMfa,
  regenerateMyMfaRecoveryCodes,
} from "@/backend/modules/users/service";

const ownerMembership = {
  organizationId: "org-1",
  ownerUserId: "user-1",
  role: "contractor_admin",
  status: "active",
};

describe("MFA self-service boundaries", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.requireSession.mockResolvedValue({
      authenticated: true,
      user: { id: "user-1", email: "owner@example.com", platformRole: null },
    });
    mocks.memberships.mockResolvedValue([ownerMembership]);
    mocks.security.mockResolvedValue({
      _id: { toString: () => "user-1" },
      email: "owner@example.com",
      passwordHash: "password-hash",
      sessionVersion: 2,
      mfaPendingSecret: { iv: "iv", ciphertext: "cipher", authTag: "tag" },
      mfaPendingExpiresAt: new Date(Date.now() + 60_000),
    });
    mocks.verifyPassword.mockResolvedValue(true);
    mocks.verifyTotp.mockReturnValue(42);
    mocks.reserve.mockResolvedValue(true);
    mocks.startEnrollment.mockResolvedValue(true);
    mocks.activate.mockResolvedValue(true);
  });

  it("denies a non-owner before any MFA mutation", async () => {
    mocks.memberships.mockResolvedValue([{ ...ownerMembership, ownerUserId: "other-user" }]);

    await expect(beginMyMfaEnrollment({ currentPassword: "password" })).rejects.toMatchObject({
      reason: "forbidden",
    });

    expect(mocks.reserve).not.toHaveBeenCalled();
    expect(mocks.startEnrollment).not.toHaveBeenCalled();
  });

  it("persists failed password attempts and blocks enrollment when the account limit is reached", async () => {
    mocks.reserve.mockResolvedValue(false);

    await expect(beginMyMfaEnrollment({ currentPassword: "password" })).rejects.toMatchObject({
      reason: "rate_limited",
    });

    expect(mocks.security).not.toHaveBeenCalled();
    expect(mocks.startEnrollment).not.toHaveBeenCalled();
  });

  it("does not activate MFA for an expired pending enrollment", async () => {
    mocks.security.mockResolvedValue({
      ...await mocks.security(),
      mfaPendingExpiresAt: new Date("2026-12-04T09:00:00Z"),
    });

    await expect(confirmMyMfaEnrollment({ token: "123456" })).rejects.toMatchObject({
      reason: "setup_expired",
    });

    expect(mocks.activate).not.toHaveBeenCalled();
  });

  it("does not activate MFA for an invalid authenticator code", async () => {
    mocks.verifyTotp.mockReturnValue(null);

    await expect(confirmMyMfaEnrollment({ token: "000000" })).rejects.toMatchObject({
      reason: "invalid_factor",
    });

    expect(mocks.activate).not.toHaveBeenCalled();
    expect(mocks.clear).not.toHaveBeenCalled();
  });

  it("clears the account attempt limit only after successful enrollment", async () => {
    const result = await confirmMyMfaEnrollment({ token: "123456" });

    expect(result.recoveryCodes).toEqual(["once"]);
    expect(mocks.activate).toHaveBeenCalledOnce();
    expect(mocks.clear).toHaveBeenCalledWith("owner@example.com");
  });

  it.each([
    ["disable", () => disableMyMfa({ currentPassword: "password", tokenOrRecoveryCode: "123456" })],
    [
      "regenerate recovery codes",
      () => regenerateMyMfaRecoveryCodes({ currentPassword: "password", tokenOrRecoveryCode: "123456" }),
    ],
  ])("denies non-owners before the %s mutation", async (_label, operation) => {
    mocks.memberships.mockResolvedValue([{ ...ownerMembership, ownerUserId: "other-user" }]);

    await expect(operation()).rejects.toMatchObject({ reason: "forbidden" });

    expect(mocks.reserve).not.toHaveBeenCalled();
    expect(mocks.disable).not.toHaveBeenCalled();
    expect(mocks.replaceRecovery).not.toHaveBeenCalled();
  });

  it.each([
    ["disable", () => disableMyMfa({ currentPassword: "password", tokenOrRecoveryCode: "123456" })],
    [
      "regenerate recovery codes",
      () => regenerateMyMfaRecoveryCodes({ currentPassword: "password", tokenOrRecoveryCode: "123456" }),
    ],
  ])("blocks the %s operation when the persistent account limit is exhausted", async (_label, operation) => {
    mocks.reserve.mockResolvedValue(false);

    await expect(operation()).rejects.toMatchObject({ reason: "rate_limited" });

    expect(mocks.security).not.toHaveBeenCalled();
    expect(mocks.disable).not.toHaveBeenCalled();
    expect(mocks.replaceRecovery).not.toHaveBeenCalled();
  });

  it("disables MFA in one conditional account update after verifying password and TOTP", async () => {
    mocks.security.mockResolvedValue({
      _id: { toString: () => "user-1" },
      email: "owner@example.com",
      passwordHash: "password-hash",
      sessionVersion: 2,
      mfaEnabledAt: new Date(),
      mfaSecret: { iv: "iv", ciphertext: "cipher", authTag: "tag" },
      mfaLastTotpCounter: 41,
    });
    mocks.disable.mockResolvedValue(true);

    await disableMyMfa({ currentPassword: "password", tokenOrRecoveryCode: "123456" });

    expect(mocks.disable).toHaveBeenCalledWith({
      userId: "user-1",
      sessionVersion: 2,
      factor: { totpCounter: 42 },
    });
    expect(mocks.clear).toHaveBeenCalledWith("owner@example.com");
  });

  it("replaces recovery codes atomically with a verified factor", async () => {
    mocks.security.mockResolvedValue({
      _id: { toString: () => "user-1" },
      email: "owner@example.com",
      passwordHash: "password-hash",
      sessionVersion: 2,
      mfaEnabledAt: new Date(),
      mfaSecret: { iv: "iv", ciphertext: "cipher", authTag: "tag" },
      mfaLastTotpCounter: 41,
    });
    mocks.replaceRecovery.mockResolvedValue(true);

    await expect(
      regenerateMyMfaRecoveryCodes({ currentPassword: "password", tokenOrRecoveryCode: "123456" }),
    ).resolves.toEqual({ recoveryCodes: ["once"] });

    expect(mocks.replaceRecovery).toHaveBeenCalledWith({
      userId: "user-1",
      sessionVersion: 2,
      hashes: ["hash"],
      factor: { totpCounter: 42 },
    });
    expect(mocks.clear).toHaveBeenCalledWith("owner@example.com");
  });
});
