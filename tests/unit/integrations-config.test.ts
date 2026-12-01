import { afterEach, describe, expect, it, vi } from "vitest";
import { connectDatabase } from "@/backend/database/mongoose";
import { sendTransactionalEmail } from "@/backend/integrations/email/mailer";
import { createPrivateUploadUrl } from "@/backend/integrations/storage/r2";
import { getStripeClient } from "@/backend/integrations/stripe/client";

afterEach(() => vi.unstubAllEnvs());

describe("optional integrations without credentials", () => {
  it("fails closed with clear configuration errors without connecting externally", async () => {
    for (const name of [
      "MONGODB_URI",
      "R2_ACCOUNT_ID",
      "R2_ACCESS_KEY_ID",
      "R2_SECRET_ACCESS_KEY",
      "R2_BUCKET_NAME",
      "STRIPE_SECRET_KEY",
      "SMTP_HOST",
      "SMTP_USER",
      "SMTP_PASSWORD",
      "SMTP_FROM_EMAIL",
    ]) {
      vi.stubEnv(name, undefined);
    }

    await expect(connectDatabase()).rejects.toThrow("MongoDB is not configured.");
    expect(() => getStripeClient()).toThrow("Stripe is not configured.");
    await expect(
      createPrivateUploadUrl({
        organizationId: "org-1",
        documentId: "doc-1",
        contentType: "application/pdf",
      }),
    ).rejects.toThrow("Private document storage is not configured.");
    await expect(
      sendTransactionalEmail({ to: "person@example.com", subject: "Test", text: "No email sent." }),
    ).rejects.toThrow("SMTP email is not configured.");
  });
});
