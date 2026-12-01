import { describe, expect, it } from "vitest";
import { adminBootstrapSchema } from "@/shared/validations/admin-bootstrap";

describe("one-time Super Admin bootstrap validation", () => {
  it("normalizes the email and accepts a bcrypt-safe password", () => {
    expect(
      adminBootstrapSchema.parse({
        name: "  ECOMPEE Admin  ",
        email: "  Admin@Example.ie ",
        password: "a safe initial passphrase",
      }),
    ).toEqual({
      name: "ECOMPEE Admin",
      email: "admin@example.ie",
      password: "a safe initial passphrase",
    });
  });

  it("rejects short, invalid and bcrypt-oversized input", () => {
    expect(
      adminBootstrapSchema.safeParse({
        name: "Admin",
        email: "admin@example.ie",
        password: "short",
      }).success,
    ).toBe(false);
    expect(
      adminBootstrapSchema.safeParse({
        name: "Admin",
        email: "invalid-email",
        password: "a safe initial passphrase",
      }).success,
    ).toBe(false);
    expect(
      adminBootstrapSchema.safeParse({
        name: "Admin",
        email: "admin@example.ie",
        password: "🔒".repeat(19),
      }).success,
    ).toBe(false);
  });
});
