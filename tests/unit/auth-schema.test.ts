import { describe, expect, it } from "vitest";
import { credentialsSchema, preAuthCredentialsSchema } from "@/shared/validations/auth";

describe("credentials validation", () => {
  it("normalizes email before lookup", () => {
    expect(
      credentialsSchema.parse({ email: "  Admin@Example.IE ", password: "a secure passphrase" }),
    ).toEqual({ email: "admin@example.ie", password: "a secure passphrase" });
  });

  it("rejects malformed emails and missing or oversized passwords", () => {
    expect(credentialsSchema.safeParse({ email: "not-an-email", password: "pass" }).success).toBe(
      false,
    );
    expect(credentialsSchema.safeParse({ email: "person@example.ie", password: "" }).success).toBe(
      false,
    );
    expect(
      credentialsSchema.safeParse({ email: "person@example.ie", password: "x".repeat(129) })
        .success,
    ).toBe(false);
    expect(
      credentialsSchema.safeParse({ email: "person@example.ie", password: "🔒".repeat(19) })
        .success,
    ).toBe(false);
  });
});

describe("pre-auth credentials validation", () => {
  it("accepts a single-use challenge with one TOTP or recovery factor", () => {
    const preAuthToken = "A".repeat(43);
    expect(preAuthCredentialsSchema.safeParse({ preAuthToken, totpCode: "123456" }).success).toBe(
      true,
    );
    expect(
      preAuthCredentialsSchema.safeParse({ preAuthToken, recoveryCode: "ABCDE-FGHIJ-KLMNO-PQRST" })
        .success,
    ).toBe(true);
  });

  it("rejects direct password credentials, malformed tokens and multiple factors", () => {
    expect(
      preAuthCredentialsSchema.safeParse({ email: "person@example.ie", password: "password" })
        .success,
    ).toBe(false);
    expect(
      preAuthCredentialsSchema.safeParse({ preAuthToken: "short", totpCode: "123456" }).success,
    ).toBe(false);
    expect(
      preAuthCredentialsSchema.safeParse({
        preAuthToken: "A".repeat(43),
        totpCode: "123456",
        recoveryCode: "ABCDE-FGHIJ-KLMNO-PQRST",
      }).success,
    ).toBe(false);
  });
});
