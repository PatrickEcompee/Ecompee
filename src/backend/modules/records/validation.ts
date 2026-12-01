import { z } from "zod";

const text = (max: number) => z.string().trim().max(max);

export const subcontractorInputSchema = z.object({
  name: text(160).min(1),
  trade: text(80).min(1),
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
  trade: text(80).min(1),
  role: text(80).min(1),
});

export const workerUpdateSchema = workerInputSchema.partial();

export const newTradeSchema = z.object({ trade: text(80).min(1) });
export const requirementSchema = z.object({
  name: text(160).min(1),
  type: z.enum(["Insurance", "Training", "Qualification", "Other record"]),
  noExpiry: z.boolean(),
  renewalMonths: z.number().int().min(1).max(120).optional(),
}).refine((value) => value.noExpiry || value.renewalMonths !== undefined);
export const requirementTemplateUpdateSchema = z.object({ requirements: z.array(requirementSchema).max(100) });
