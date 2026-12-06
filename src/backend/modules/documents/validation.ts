import { z } from "zod";
import { uploadSizeCeilingBytes } from "@/shared/constants/uploads";
import { businessToday } from "@/shared/utils/dates";

export const beginUploadInputSchema = z.object({
  itemId: z.string().regex(/^[a-f\d]{24}$/i),
  fileName: z
    .string()
    .trim()
    .min(1)
    .max(200)
    .refine((name) => !/[\\/\u0000-\u001f]/.test(name)),
  contentType: z.string().trim().max(100),
  size: z.number().int().min(1).max(uploadSizeCeilingBytes),
});

const isoDate = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/)
  .refine((value) => !Number.isNaN(Date.parse(`${value}T00:00:00Z`)));
const optionalText = (max: number) => z.string().trim().max(max).default("");

const evidenceMetadataFields = {
  issuer: optionalText(160),
  certificateNumber: optionalText(120),
  issueDate: z.union([isoDate, z.literal("")]).default(""),
  expiryDate: z.union([isoDate, z.literal("")]).default(""),
  noExpiry: z.boolean().default(false),
};

const issuedByToday = (value: { issueDate: string }) =>
  !value.issueDate || value.issueDate <= businessToday();

function hasValidExpiry(value: { expiryDate: string; noExpiry: boolean; issueDate: string }) {
  if (value.noExpiry) return value.expiryDate === "";
  if (!value.expiryDate || value.expiryDate < businessToday()) return false;
  return !value.issueDate || value.issueDate <= value.expiryDate;
}

export const reviewDecisionInputSchema = z.discriminatedUnion("decision", [
  z
    .object({ decision: z.literal("accepted"), note: optionalText(500), ...evidenceMetadataFields })
    .refine(hasValidExpiry)
    .refine(issuedByToday),
  z.object({
    decision: z.literal("rejected"),
    reason: z.string().trim().min(1).max(500),
    note: optionalText(500),
  }),
]);

export const documentMetadataInputSchema = z
  .object({ note: optionalText(500), ...evidenceMetadataFields })
  .refine((value) => !value.issueDate || !value.expiryDate || value.issueDate <= value.expiryDate)
  .refine(issuedByToday);
