import { describe, expect, it } from "vitest";
import { credentialsSchema } from "@/shared/validations/auth";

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
