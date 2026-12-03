import "server-only";

import { Types } from "mongoose";
import { requireSession } from "@/backend/auth/session";
import { authorizeCurrentTenantAccess } from "@/backend/security/tenant-access";
import * as recordsRepository from "./repository";
import * as industryRepository from "./industry-repository";
import { isDuplicateKeyError } from "@/backend/modules/shared/record-utils";
import { industryOptions } from "@/shared/validations/industry";
import type { z } from "zod";
import type {
  industryArchiveSchema,
  industryRenameSchema,
  newIndustrySchema,
  requirementTemplateUpdateSchema,
} from "@/backend/modules/records/validation";

type NewIndustryInput = z.infer<typeof newIndustrySchema>;
type RequirementTemplateUpdate = z.infer<typeof requirementTemplateUpdateSchema>;
type IndustryRename = z.infer<typeof industryRenameSchema>;

export async function listIndustries(organizationId: string) {
  const access = await authorizeCurrentTenantAccess(organizationId, "compliance:read");
  if (!access.allowed) return access;
  const custom = await industryRepository.listIndustries(access.organizationId);
  return {
    allowed: true as const,
    industries: [
      ...industryOptions,
      ...custom.map((item) => ({
        id: item._id.toString(),
        value: item.value ?? item.name,
        label: item.name,
        custom: true as const,
        status: item.status ?? ("active" as const),
      })),
    ],
  };
}

export async function createIndustry(organizationId: string, name: string) {
  const access = await authorizeCurrentTenantAccess(organizationId, "compliance:manage");
  if (!access.allowed) return access;
  const auth = await requireSession();
  if (!auth.authenticated) return { allowed: false as const, reason: "unauthenticated" as const };
  const normalizedName = name.trim().toLocaleLowerCase("en-IE");
  if (industryOptions.some((item) => item.label.toLocaleLowerCase("en-IE") === normalizedName))
    return { allowed: false as const, reason: "duplicate" as const };
  try {
    let industry = await industryRepository.findIndustry(access.organizationId, name);
    if (industry?.status === "archived")
      return { allowed: false as const, reason: "duplicate" as const };
    if (!industry) {
      const id = new Types.ObjectId();
      try {
        industry = await industryRepository.createIndustry({
          _id: id,
          organizationId: new Types.ObjectId(access.organizationId),
          value: `custom:${id.toString()}`,
          name: name.trim(),
          normalizedName,
          createdBy: auth.user.id,
        });
      } catch (error) {
        if (!isDuplicateKeyError(error)) throw error;
        industry = await industryRepository.findIndustry(access.organizationId, name);
        if (!industry) return { allowed: false as const, reason: "duplicate" as const };
      }
    }
    const key = industry.value ?? industry.name;
    try {
      await recordsRepository.ensureIndustryTemplate(
        new Types.ObjectId(access.organizationId),
        key,
        auth.user.id,
      );
    } catch (error) {
      if (!isDuplicateKeyError(error)) throw error;
    }
    return {
      allowed: true as const,
      industry: {
        id: industry._id.toString(),
        value: key,
        label: industry.name,
        custom: true as const,
        status: industry.status ?? ("active" as const),
      },
    };
  } catch (error) {
    if (isDuplicateKeyError(error)) return { allowed: false as const, reason: "duplicate" as const };
    throw error;
  }
}

export async function industryBelongsToOrganization(organizationId: string, industry: string) {
  return Boolean(await resolveIndustryForOrganization(organizationId, industry));
}

export async function resolveIndustryForOrganization(
  organizationId: string,
  industry: string,
  includeArchived = false,
) {
  const builtIn = industryOptions.find((option) => option.value === industry);
  if (builtIn) return builtIn.value;
  const record = await industryRepository.findIndustryByValue(organizationId, industry);
  if (!record || (!includeArchived && record.status === "archived")) return null;
  return record.value ?? record.name;
}

export async function renameIndustry(
  organizationId: string,
  industryId: string,
  input: IndustryRename,
) {
  const access = await authorizeCurrentTenantAccess(organizationId, "compliance:manage");
  if (!access.allowed) return access;
  if (!Types.ObjectId.isValid(industryId))
    return { allowed: false as const, reason: "not_found" as const };
  const current = await industryRepository.findIndustryById(access.organizationId, industryId);
  if (!current) return { allowed: false as const, reason: "not_found" as const };
  const normalizedName = input.name.trim().toLocaleLowerCase("en-IE");
  if (industryOptions.some((option) => option.label.toLocaleLowerCase("en-IE") === normalizedName))
    return { allowed: false as const, reason: "duplicate" as const };
  try {
    const record = await industryRepository.renameIndustry(access.organizationId, industryId, {
      name: input.name.trim(),
      normalizedName,
      value: current.value ?? current.name,
    });
    if (!record) return { allowed: false as const, reason: "not_found" as const };
    return {
      allowed: true as const,
      industry: {
        id: record._id.toString(),
        value: record.value ?? current.name,
        label: record.name,
        custom: true as const,
        status: record.status ?? ("active" as const),
      },
    };
  } catch (error) {
    if (isDuplicateKeyError(error)) return { allowed: false as const, reason: "duplicate" as const };
    throw error;
  }
}

export async function archiveIndustry(
  organizationId: string,
  industryId: string,
  archived: z.infer<typeof industryArchiveSchema>["archived"],
) {
  const access = await authorizeCurrentTenantAccess(organizationId, "compliance:manage");
  if (!access.allowed) return access;
  if (!Types.ObjectId.isValid(industryId))
    return { allowed: false as const, reason: "not_found" as const };
  const record = await industryRepository.setIndustryStatus(
    access.organizationId,
    industryId,
    archived ? "archived" : "active",
  );
  if (!record) return { allowed: false as const, reason: "not_found" as const };
  return {
    allowed: true as const,
    industry: {
      id: record._id.toString(),
      value: record.value ?? record.name,
      label: record.name,
      custom: true as const,
      status: record.status ?? (archived ? ("archived" as const) : ("active" as const)),
    },
  };
}

function serializeTemplate(template: {
  _id: Types.ObjectId;
  industry: string;
  requirements: { _id: Types.ObjectId; name: string; scope: "company" | "worker" }[];
}) {
  return {
    id: template._id.toString(),
    industry: template.industry,
    requirements: template.requirements.map((item) => ({
      id: item._id.toString(),
      name: item.name,
      scope: item.scope,
    })),
  };
}

export async function listRequirementTemplates(organizationId: string) {
  const access = await authorizeCurrentTenantAccess(organizationId, "compliance:read");
  if (!access.allowed) return access;
  const auth = await requireSession();
  if (!auth.authenticated) return { allowed: false as const, reason: "unauthenticated" as const };
  const tenantId = new Types.ObjectId(access.organizationId);
  if (access.role === "contractor_admin") {
    const builtInIndustries = industryOptions.map((item) => item.value);
    await recordsRepository.clearUneditedStarterRequirements(
      tenantId,
      builtInIndustries,
      auth.user.id,
    );
    for (const industry of builtInIndustries) {
      try {
        await recordsRepository.ensureIndustryTemplate(tenantId, industry, auth.user.id);
      } catch (error) {
        if (!isDuplicateKeyError(error)) throw error;
      }
    }
  }
  const customIndustries = await industryRepository.listIndustries(access.organizationId);
  for (const industry of customIndustries) {
    try {
      await recordsRepository.ensureIndustryTemplate(
        tenantId,
        industry.value ?? industry.name,
        auth.user.id,
      );
    } catch (error) {
      if (!isDuplicateKeyError(error)) throw error;
    }
  }
  const [templates, subcontractors] = await Promise.all([
    recordsRepository.findRequirementTemplates(access.organizationId),
    recordsRepository.countActiveSubcontractorsByIndustry(tenantId),
  ]);
  const companyCounts = new Map(subcontractors.map((item) => [String(item._id), item.count as number]));
  return {
    allowed: true as const,
    templates: templates.map((template) => ({
      ...serializeTemplate(template),
      usedBy: companyCounts.get(template.industry) ?? 0,
    })),
  };
}

export async function createRequirementTemplate(organizationId: string, input: NewIndustryInput) {
  const access = await authorizeCurrentTenantAccess(organizationId, "compliance:manage");
  if (!access.allowed) return access;
  if (!(await industryBelongsToOrganization(access.organizationId, input.industry)))
    return { allowed: false as const, reason: "invalid_industry" as const };
  const auth = await requireSession();
  if (!auth.authenticated) return { allowed: false as const, reason: "unauthenticated" as const };
  try {
    const template = await recordsRepository.createRequirementTemplateRecord({
      organizationId: access.organizationId,
      industry: input.industry,
      requirements: [],
      isStarter: false,
      updatedBy: auth.user.id,
    });
    return { allowed: true as const, template: { ...serializeTemplate(template), usedBy: 0 } };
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
  return { allowed: true as const, template: serializeTemplate(template) };
}
