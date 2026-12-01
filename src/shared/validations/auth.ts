import { z } from "zod";

export const credentialsSchema = z.object({
  email: z
    .string()
    .trim()
    .email()
    .max(254)
    .transform((email) => email.toLowerCase()),
  password: z
    .string()
    .min(1)
    .max(128)
    .refine((password) => new TextEncoder().encode(password).length <= 72, {
      message: "Password must not exceed 72 UTF-8 bytes.",
    }),
});

export type CredentialsInput = z.input<typeof credentialsSchema>;
export type Credentials = z.output<typeof credentialsSchema>;

export const registrationSchema = z.object({
  name: z.string().trim().min(2).max(120),
  company: z.string().trim().min(2).max(160),
  email: credentialsSchema.shape.email,
  password: z
    .string()
    .min(6)
    .max(128)
    .refine((password) => new TextEncoder().encode(password).length <= 72, {
      message: "Password must not exceed 72 UTF-8 bytes.",
    }),
});

export const emailSchema = credentialsSchema.shape.email;
