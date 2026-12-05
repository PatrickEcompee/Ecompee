import { describe, expect, it } from "vitest";
import { parsePublicEnv } from "@/config/public-env";
import { parseServerEnv } from "@/shared/validations/env-schema";

describe("environment validation", () => {
  it("allows the foundation to start without optional provider credentials", () => {
    const result = parseServerEnv({
      NODE_ENV: "test",
      APP_URL: "http://localhost:3000",
      MONGODB_URI: "",
      MONGODB_TLS: "",
      AUTH_SECRET: "",
      R2_ACCOUNT_ID: "",
      R2_ACCESS_KEY_ID: "",
      R2_SECRET_ACCESS_KEY: "",
      R2_BUCKET_NAME: "",
      R2_ENDPOINT: "",
      STRIPE_SECRET_KEY: "",
      SMTP_HOST: "",
      SMTP_USER: "",
      SMTP_PASSWORD: "",
      SMTP_FROM_EMAIL: "",
      ALL_ACTION_SAFETY_EMAIL: "",
      INTERNAL_HEALTH_TOKEN: "",
    });
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.MONGODB_URI).toBeUndefined();
      expect(result.data.SMTP_PORT).toBe(587);
      expect(result.data.WORKER_ENABLED).toBe("false");
    }
  });

  it("rejects malformed email and out-of-range SMTP settings", () => {
    expect(parseServerEnv({ SMTP_FROM_EMAIL: "not-an-email", SMTP_PORT: "70000" }).success).toBe(
      false,
    );
  });

  it("keeps public settings limited to NEXT_PUBLIC values", () => {
    const result = parsePublicEnv({
      NEXT_PUBLIC_APP_NAME: "ECOMPEE",
      NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY: "pk_test_example",
    });
    expect(result.success).toBe(true);
    if (result.success)
      expect(Object.keys(result.data).sort()).toEqual([
        "NEXT_PUBLIC_APP_NAME",
        "NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY",
      ]);
  });
});

describe("MFA environment validation", () => {
  it("accepts an optional base64 encoded 32-byte MFA key", () => {
    expect(
      parseServerEnv({ MFA_ENCRYPTION_KEY: Buffer.alloc(32, 1).toString("base64") }).success,
    ).toBe(true);
    expect(parseServerEnv({}).success).toBe(true);
  });

  it("rejects a malformed or wrong-length MFA key when provided", () => {
    expect(parseServerEnv({ MFA_ENCRYPTION_KEY: "not-base64!" }).success).toBe(false);
    expect(
      parseServerEnv({ MFA_ENCRYPTION_KEY: Buffer.alloc(16).toString("base64") }).success,
    ).toBe(false);
  });

  it("does not expose the MFA encryption key in public configuration", () => {
    const result = parsePublicEnv({ MFA_ENCRYPTION_KEY: Buffer.alloc(32, 1).toString("base64") });

    expect(result.success).toBe(true);
    if (result.success) expect(Object.keys(result.data)).not.toContain("MFA_ENCRYPTION_KEY");
  });
});
