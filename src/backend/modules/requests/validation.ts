import { z } from "zod";

const objectId = z.string().regex(/^[a-f\d]{24}$/i);

const requestItemInputSchema = z
  .object({
    requirementId: objectId.optional(),
    name: z.string().trim().min(1).max(160).optional(),
    workerId: objectId.optional(),
  })
  .refine((item) => Boolean(item.requirementId) !== Boolean(item.name), {
    message: "Choose a checklist document or enter a custom document name.",
  });

export const documentRequestInputSchema = z
  .object({
    subcontractorId: objectId,
    items: z.array(requestItemInputSchema).min(1).max(50),
    recipientEmail: z.email().trim().toLowerCase().max(254).optional(),
    message: z.string().trim().max(1000).optional().default(""),
    expiresInDays: z.union([z.literal(7), z.literal(14), z.literal(30)]).optional(),
  })
  .refine(
    (input) => {
      const keys = input.items.map(
        (item) => `${item.workerId ?? "company"}:${item.requirementId ?? item.name!.toLowerCase()}`,
      );
      return new Set(keys).size === keys.length;
    },
    { message: "Each document can be requested once for the company or each worker." },
  );

export const uploadLinkTokenSchema = z.string().regex(/^[A-Za-z0-9_-]{43}$/);
