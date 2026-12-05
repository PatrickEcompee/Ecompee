import { z } from "zod";

export const companyAdminMfaResetSchema = z
  .object({
    email: z
      .string()
      .trim()
      .email()
      .max(254)
      .transform((value) => value.toLowerCase()),
    verificationReference: z.string().trim().min(4).max(160),
    reason: z.string().trim().min(10).max(500),
    ownerContactVerified: z.literal(true),
  })
  .strict();
