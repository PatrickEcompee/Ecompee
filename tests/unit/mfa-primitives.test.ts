import { describe, expect, it } from "vitest";
import { generateTotpEnrollment, verifyTotp } from "@/backend/security/totp";
import { decryptMfaSecret, encryptMfaSecret } from "@/backend/security/mfa-encryption";
import { createRecoveryCodes, verifyRecoveryCode } from "@/backend/security/recovery-codes";

describe("MFA primitives", () => {
  it("verifies RFC 6238 SHA1 six-digit TOTP values with one-step clock skew", () => {
    const secret = "GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ";
    const time = new Date(59_000);

    expect(verifyTotp(secret, "287082", time)).toBe(1);
    expect(verifyTotp(secret, "287082", new Date(89_000))).toBe(1);
    expect(verifyTotp(secret, "287082", new Date(29_000))).toBe(1);
    expect(verifyTotp(secret, "000000", time)).toBeNull();
  });

  it("creates standard authenticator enrollment details", () => {
    const enrollment = generateTotpEnrollment("owner@example.com");

    expect(enrollment.secret).toMatch(/^[A-Z2-7]+$/);
    expect(enrollment.otpauthUri).toContain("otpauth://totp/ECOMPEE:");
    expect(enrollment.otpauthUri).toContain("algorithm=SHA1");
    expect(enrollment.otpauthUri).toContain("digits=6");
    expect(enrollment.otpauthUri).toContain("period=30");
  });

  it("encrypts secrets and detects tampering or the wrong key", () => {
    const originalKey = process.env.MFA_ENCRYPTION_KEY;
    process.env.MFA_ENCRYPTION_KEY = Buffer.alloc(32, 7).toString("base64");
    const encrypted = encryptMfaSecret("TOP-SECRET");

    expect(decryptMfaSecret(encrypted)).toBe("TOP-SECRET");
    expect(() => decryptMfaSecret({ ...encrypted, ciphertext: "AA==" })).toThrow();
    process.env.MFA_ENCRYPTION_KEY = Buffer.alloc(32, 8).toString("base64");
    expect(() => decryptMfaSecret(encrypted)).toThrow();

    if (originalKey === undefined) delete process.env.MFA_ENCRYPTION_KEY;
    else process.env.MFA_ENCRYPTION_KEY = originalKey;
  });

  it("creates ten one-time recovery codes as salted hashes", () => {
    const result = createRecoveryCodes();

    expect(result.codes).toHaveLength(10);
    expect(result.hashes).toHaveLength(10);
    expect(new Set(result.hashes).size).toBe(10);
    expect(result.hashes).not.toContain(result.codes[0]);
    expect(verifyRecoveryCode(result.codes[0], result.hashes)).toBe(result.hashes[0]);
    expect(verifyRecoveryCode("invalid", result.hashes)).toBeNull();
  });
});
