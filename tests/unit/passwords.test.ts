import { describe, expect, it } from "vitest";
import { hashPassword, verifyPassword } from "@/backend/security/passwords";

describe("password hashing", () => {
  it("rejects passwords outside the bcrypt-safe length bounds", async () => {
    expect(() => hashPassword("12345")).toThrow("at least 6 characters");
    expect(() => hashPassword("🔒".repeat(19))).toThrow("72 UTF-8 bytes");
    await expect(verifyPassword("🔒".repeat(19), "unused-hash")).resolves.toBe(false);
  });

  it("hashes and verifies an allowed password without storing plaintext", async () => {
    const password = "a secure passphrase";
    const hash = await hashPassword(password);
    expect(hash).not.toBe(password);
    await expect(verifyPassword(password, hash)).resolves.toBe(true);
    await expect(verifyPassword("a different passphrase", hash)).resolves.toBe(false);
  });
});
