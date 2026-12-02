import "server-only";

import { requireSession } from "@/backend/auth/session";
import * as repository from "./platform-library-repository";
import { normalizeName } from "@/backend/modules/shared/record-utils";
import { isDuplicateKeyError } from "@/backend/modules/shared/record-utils";
import { requirementSchema } from "@/backend/modules/records/validation";
import { Types } from "mongoose";
import { z } from "zod";

const templateSchema = z.object({
  trade: z.string().trim().min(1).max(80),
  requirements: z.array(requirementSchema).max(100),
});

async function authorizePlatformAdmin() {
  const auth = await requireSession();
  if (!auth.authenticated) return { allowed: false as const, reason: "unauthenticated" as const };
  if (auth.user.platformRole !== "platform_super_admin")
    return { allowed: false as const, reason: "forbidden" as const };
  return { allowed: true as const, actorId: auth.user.id };
}

async function ensureSeeded(actorId: string) {
  return repository.ensurePlatformRequirementSeeds(actorId);
}

export async function listPlatformRequirementLibrary() {
  const access = await authorizePlatformAdmin();
  if (!access.allowed) return access;
  const templates = await ensureSeeded(access.actorId);
  return { allowed: true as const, templates: templates.map(serializeTemplate) };
}

export async function savePlatformRequirementTemplate(input: unknown, templateId?: string) {
  const access = await authorizePlatformAdmin();
  if (!access.allowed) return access;
  const parsed = templateSchema.safeParse(input);
  if (!parsed.success) return { allowed: false as const, reason: "validation" as const };
  await ensureSeeded(access.actorId);
  const normalizedTrade = normalizeName(parsed.data.trade);
  const values = {
    ...parsed.data,
    normalizedTrade,
    updatedBy: access.actorId,
    active: true,
  };
  try {
    const template = templateId
      ? await repository.updatePlatformRequirementTemplate(templateId, values)
      : await repository.upsertPlatformRequirementTemplate(normalizedTrade, values);
    if (!template) return { allowed: false as const, reason: "not_found" as const };
    return { allowed: true as const, template: serializeTemplate(template) };
  } catch (error) {
    if (isDuplicateKeyError(error))
      return { allowed: false as const, reason: "duplicate" as const };
    throw error;
  }
}

export async function removePlatformRequirementTemplate(templateId: string) {
  const access = await authorizePlatformAdmin();
  if (!access.allowed) return access;
  if (!Types.ObjectId.isValid(templateId))
    return { allowed: false as const, reason: "not_found" as const };
  await ensureSeeded(access.actorId);
  const result = await repository.archivePlatformRequirementTemplate(templateId);
  if (result.modifiedCount !== 1) return { allowed: false as const, reason: "not_found" as const };
  return { allowed: true as const };
}

function serializeTemplate(
  template:
    | NonNullable<Awaited<ReturnType<typeof repository.upsertPlatformRequirementTemplate>>>
    | Awaited<ReturnType<typeof repository.listPlatformRequirementTemplates>>[number],
) {
  return {
    id: template._id.toString(),
    trade: template.trade,
    requirements: template.requirements.map((item) => ({
      id: item._id.toString(),
      name: item.name,
      type: item.type,
      scope: item.scope,
      noExpiry: item.noExpiry,
      renewalMonths: item.renewalMonths,
    })),
  };
}
