import { z } from "zod";

export const adminBootstrapSchema = z.object({
  name: z.string().trim().min(2).max(120),
  email: z
    .string()
    .trim()
    .email()
    .max(254)
    .transform((email) => email.toLowerCase()),
  password: z
    .string()
    .min(6)
    .max(128)
    .refine((password) => new TextEncoder().encode(password).length <= 72, {
      message: "Password must not exceed 72 UTF-8 bytes.",
    }),
});

export type AdminBootstrapInput = z.input<typeof adminBootstrapSchema>;
