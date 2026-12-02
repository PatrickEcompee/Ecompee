import "server-only";

import { Types } from "mongoose";
import { requireSession } from "@/backend/auth/session";
import { authorizeCurrentTenantAccess } from "@/backend/security/tenant-access";
import * as platformLibraryRepository from "./platform-library-repository";
import * as recordsRepository from "./repository";
import { isDuplicateKeyError, normalizeName } from "@/backend/modules/shared/record-utils";
import type { z } from "zod";
import type {
  newTradeSchema,
  requirementTemplateUpdateSchema,
} from "@/backend/modules/records/validation";

type NewTradeInput = z.infer<typeof newTradeSchema>;
type RequirementTemplateUpdate = z.infer<typeof requirementTemplateUpdateSchema>;
export async function listRequirementTemplates(organizationId: string) {
  const access = await authorizeCurrentTenantAccess(organizationId, "compliance:read");
  if (!access.allowed) return access;
  const auth = await requireSession();
  if (!auth.authenticated) return { allowed: false as const, reason: "unauthenticated" as const };
  const tenantId = new Types.ObjectId(access.organizationId);
  if (access.role === "contractor_admin") {
    const catalog = await platformLibraryRepository.ensurePlatformRequirementSeeds(auth.user.id);
    for (const template of catalog) {
      try {
        await recordsRepository.ensureStarterTemplate(
          tenantId,
          template.trade,
          template.normalizedTrade,
          template.requirements,
          auth.user.id,
        );
      } catch (error) {
        if (!isDuplicateKeyError(error)) throw error;
      }
    }
  }
  const [templates, subcontractors] = await Promise.all([
    recordsRepository.findRequirementTemplates(access.organizationId),
    recordsRepository.countActiveSubcontractorsByTrade(tenantId),
  ]);
  const companyCounts = new Map(
    subcontractors.map((item) => [normalizeName(String(item._id)), item.count as number]),
  );
  return {
    allowed: true as const,
    templates: templates.map((item) => ({
      id: item._id.toString(),
      trade: item.trade,
      isStarter: item.isStarter,
      requirements: item.requirements.map((requirement) => ({
        id: requirement._id.toString(),
        name: requirement.name,
        type: requirement.type,
        scope: requirement.scope,
        noExpiry: requirement.noExpiry,
        renewalMonths: requirement.renewalMonths,
      })),
      usedBy: companyCounts.get(normalizeName(item.trade)) ?? 0,
    })),
  };
}

export async function createRequirementTemplate(organizationId: string, input: NewTradeInput) {
  const access = await authorizeCurrentTenantAccess(organizationId, "compliance:manage");
  if (!access.allowed) return access;
  const auth = await requireSession();
  if (!auth.authenticated) return { allowed: false as const, reason: "unauthenticated" as const };
  try {
    const template = await recordsRepository.createRequirementTemplateRecord({
      organizationId: access.organizationId,
      trade: input.trade,
      normalizedTrade: normalizeName(input.trade),
      requirements: [],
      isStarter: false,
      updatedBy: auth.user.id,
    });
    return {
      allowed: true as const,
      template: {
        id: template.id,
        trade: template.trade,
        isStarter: template.isStarter,
        requirements: [],
        usedBy: 0,
      },
    };
  } catch (error) {
    if (isDuplicateKeyError(error))
      return { allowed: false as const, reason: "duplicate" as const };
    throw error;
  }
}

export async function updateRequirementTemplate(
  organizationId: string,
  templateId: string,
  input: RequirementTemplateUpdate,
) {
  const access = await authorizeCurrentTenantAccess(organizationId, "compliance:manage");
  if (!access.allowed) return access;
  if (!Types.ObjectId.isValid(templateId))
    return { allowed: false as const, reason: "not_found" as const };
  const auth = await requireSession();
  if (!auth.authenticated) return { allowed: false as const, reason: "unauthenticated" as const };
  const template = await recordsRepository.updateRequirementTemplateRecord(
    access.organizationId,
    templateId,
    { requirements: input.requirements, updatedBy: auth.user.id, isStarter: false },
  );
  if (!template) return { allowed: false as const, reason: "not_found" as const };
  return {
    allowed: true as const,
    template: {
      id: template._id.toString(),
      trade: template.trade,
      isStarter: template.isStarter,
      requirements: template.requirements.map((requirement) => ({
        id: requirement._id.toString(),
        name: requirement.name,
        type: requirement.type,
        scope: requirement.scope,
        noExpiry: requirement.noExpiry,
        renewalMonths: requirement.renewalMonths,
      })),
    },
  };
}
