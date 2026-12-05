import { z } from "zod";
import { credentialsSchema, registrationSchema } from "@/shared/validations/auth";

export const profileUpdateSchema = z.object({
  name: z.string().trim().min(2).max(120),
  jobTitle: z.string().trim().max(120),
  contactNumber: z
    .string()
    .trim()
    .max(32)
    .refine(
      (value) =>
        value === "" ||
        (/^[+0-9().\-\s]+$/.test(value) &&
          (value.match(/\d/g)?.length ?? 0) >= 7 &&
          (value.match(/\d/g)?.length ?? 0) <= 15),
      "Enter a valid phone number.",
    ),
});

export const changePasswordSchema = z
  .object({
    currentPassword: credentialsSchema.shape.password,
    newPassword: registrationSchema.shape.password,
    confirmPassword: z.string().max(128),
  })
  .refine((input) => input.newPassword === input.confirmPassword, {
    path: ["confirmPassword"],
    message: "Passwords do not match.",
  });

export type ProfileUpdate = z.infer<typeof profileUpdateSchema>;
export type ChangePassword = z.infer<typeof changePasswordSchema>;

export const mfaEnrollmentStartSchema = z
  .object({ currentPassword: credentialsSchema.shape.password })
  .strict();
export const mfaEnrollmentConfirmSchema = z.object({ token: z.string().regex(/^\d{6}$/) }).strict();
export const mfaFactorSchema = z
  .object({
    currentPassword: credentialsSchema.shape.password,
    tokenOrRecoveryCode: z.string().trim().min(6).max(40),
  })
  .strict();
