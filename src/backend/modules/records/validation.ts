import { z } from "zod";
import { industrySchema } from "@/shared/validations/industry";

const text = (max: number) => z.string().trim().max(max);

export const subcontractorInputSchema = z.object({
  name: text(160).min(1),
  industry: industrySchema,
  contact: text(120).min(1),
  email: z.email().trim().toLowerCase().max(254),
  phone: text(40).optional().default(""),
  address: text(500).optional().default(""),
  notes: text(2000).optional().default(""),
});

export const subcontractorUpdateSchema = subcontractorInputSchema.partial();

export const workerInputSchema = z.object({
  subcontractorId: z.string().regex(/^[a-f\d]{24}$/i),
  name: text(120).min(1),
  industry: industrySchema,
  role: text(80).min(1),
});

export const workerUpdateSchema = workerInputSchema.partial();

export const portalWorkerInputSchema = workerInputSchema.pick({
  name: true,
  industry: true,
  role: true,
});
export const portalWorkerUpdateSchema = portalWorkerInputSchema
  .partial()
  .extend({ shared: z.boolean().optional() });

export const newIndustrySchema = z.object({ industry: industrySchema });
export const customIndustryInputSchema = z.object({ name: text(80).min(2) });
export const industryRenameSchema = customIndustryInputSchema;
export const industryArchiveSchema = z.object({ archived: z.boolean() });
export const requirementSchema = z
  .object({
    name: text(160).min(1),
    scope: z.enum(["company", "worker"]).default("company"),
  });
export const requirementTemplateUpdateSchema = z.object({
  requirements: z.array(requirementSchema).max(100),
});

export const evidenceMetadataInputSchema = z
  .object({
    ownerType: z.enum(["company", "worker"]),
    subcontractorId: z.string().regex(/^[a-f\d]{24}$/i),
    workerId: z
      .string()
      .regex(/^[a-f\d]{24}$/i)
      .optional(),
    requirementId: z.string().regex(/^[a-f\d]{24}$/i),
    issuer: text(160).optional().default(""),
    certificateNumber: text(120).optional().default(""),
    issueDate: z.iso.date().optional().default(""),
    noExpiry: z.boolean(),
    expiryDate: z.iso.date().optional().default(""),
  })
  .refine((input) => (input.ownerType === "worker") === Boolean(input.workerId))
  .refine((input) => (input.noExpiry ? !input.expiryDate : Boolean(input.expiryDate)), {
    message: "Enter this document's expiry date or mark it as having no expiry.",
  })
  .refine((input) => !input.issueDate || !input.expiryDate || input.expiryDate >= input.issueDate, {
    message: "Expiry date must not be before issue date.",
  });
