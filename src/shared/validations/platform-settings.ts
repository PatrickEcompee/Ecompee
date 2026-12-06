import { z } from "zod";
import { auditRanges, type AuditRange } from "@/shared/constants/audit";
import { reminderStageOptions, type ReminderStage } from "@/shared/constants/reminders";
import {
  uploadSizeLimitsMb,
  uploadTypeOptions,
  type AllowedUploadType,
} from "@/shared/constants/uploads";

const unique = <T>(values: T[]) => new Set(values).size === values.length;

export const uploadSettingsInputSchema = z.object({
  allowedTypes: z
    .array(z.enum(uploadTypeOptions as [AllowedUploadType, ...AllowedUploadType[]]), {
      error: "Choose at least one file type.",
    })
    .min(1, "Choose at least one file type.")
    .refine(unique, "Choose each file type once."),
  maxFileSizeMb: z.coerce
    .number({ error: "Enter the maximum file size in MB." })
    .int("Enter a whole number of MB.")
    .min(
      uploadSizeLimitsMb.min,
      `Enter a size from ${uploadSizeLimitsMb.min} to ${uploadSizeLimitsMb.max} MB.`,
    )
    .max(
      uploadSizeLimitsMb.max,
      `Enter a size from ${uploadSizeLimitsMb.min} to ${uploadSizeLimitsMb.max} MB.`,
    ),
});

export const reminderSettingsInputSchema = z.object({
  stages: z
    .array(
      z.custom<ReminderStage>(
        (value) => (reminderStageOptions as readonly unknown[]).includes(value),
        { error: "Choose a listed reminder." },
      ),
      { error: "Keep at least one reminder switched on." },
    )
    .min(1, "Keep at least one reminder switched on.")
    .refine(unique, "Choose each reminder once."),
});

export const auditLogQuerySchema = z.object({
  range: z.enum(Object.keys(auditRanges) as [AuditRange, ...AuditRange[]]).default("90 days"),
});

export type UploadSettingsInput = z.infer<typeof uploadSettingsInputSchema>;
export type ReminderSettingsInput = z.infer<typeof reminderSettingsInputSchema>;
