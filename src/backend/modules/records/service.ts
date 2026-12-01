import "server-only";

import { Types } from "mongoose";
import { requireSession } from "@/backend/auth/session";
import { authorizeCurrentTenantAccess } from "@/backend/security/tenant-access";
import { starterTemplates } from "@/backend/modules/records/starter-templates";
import * as recordsRepository from "@/backend/modules/records/repository";
import type { z } from "zod";
import type { newTradeSchema, requirementTemplateUpdateSchema, subcontractorInputSchema, workerInputSchema, workerUpdateSchema } from "@/backend/modules/records/validation";

type SubcontractorInput = z.infer<typeof subcontractorInputSchema>;
type WorkerInput = z.infer<typeof workerInputSchema>;
type WorkerUpdate = z.infer<typeof workerUpdateSchema>;
type NewTradeInput = z.infer<typeof newTradeSchema>;
type RequirementTemplateUpdate = z.infer<typeof requirementTemplateUpdateSchema>;

const normalizeName = (name: string) => name.normalize("NFKC").trim().replace(/\s+/g, " ").toLowerCase();

export async function listSubcontractors(organizationId: string, search = "", status: "active" | "archived" = "active") {
  const access = await authorizeCurrentTenantAccess(organizationId, "organization:read");
  if (!access.allowed) return access;

  const [records, workerCounts] = await Promise.all([
    recordsRepository.findSubcontractors(access.organizationId, status, search, escapeRegex(search)),
    recordsRepository.countActiveWorkersBySubcontractor(access.organizationId),
  ]);
  const counts = new Map(workerCounts.map((item) => [String(item._id), item.count as number]));
  return {
    allowed: true as const,
    records: records.map((record) => ({
      id: record._id.toString(), name: record.name, trade: record.trade, contact: record.contact,
      email: record.email, phone: record.phone, address: record.address, notes: record.notes,
      status: record.status, workers: counts.get(record._id.toString()) ?? 0,
    })),
  };
}

export async function createSubcontractor(organizationId: string, input: SubcontractorInput) {
  const access = await authorizeCurrentTenantAccess(organizationId, "organization:manage");
  if (!access.allowed) return access;
  const auth = await requireSession();
  if (!auth.authenticated) return { allowed: false as const, reason: "unauthenticated" as const };
  try {
    const record = await recordsRepository.createSubcontractorRecord({
      ...input, organizationId: access.organizationId, normalizedName: normalizeName(input.name),
      createdBy: auth.user.id, updatedBy: auth.user.id,
    });
    return { allowed: true as const, record: { id: record.id, name: record.name, trade: record.trade, contact: record.contact, email: record.email, phone: record.phone, address: record.address, notes: record.notes, status: record.status, workers: 0 } };
  } catch (error) {
    if (isDuplicateKeyError(error)) return { allowed: false as const, reason: "duplicate" as const };
    throw error;
  }
}

export async function updateSubcontractor(organizationId: string, subcontractorId: string, input: Partial<SubcontractorInput>) {
  const access = await authorizeCurrentTenantAccess(organizationId, "organization:manage");
  if (!access.allowed) return access;
  if (!Types.ObjectId.isValid(subcontractorId)) return { allowed: false as const, reason: "not_found" as const };
  const auth = await requireSession();
  if (!auth.authenticated) return { allowed: false as const, reason: "unauthenticated" as const };
  const update: Record<string, unknown> = { ...input, updatedBy: auth.user.id };
  if (input.name !== undefined) update.normalizedName = normalizeName(input.name);
  try {
    const record = await recordsRepository.updateSubcontractorRecord(access.organizationId, subcontractorId, update);
    if (!record) return { allowed: false as const, reason: "not_found" as const };
    return { allowed: true as const, record: { id: record._id.toString(), name: record.name, trade: record.trade, contact: record.contact, email: record.email, phone: record.phone, address: record.address, notes: record.notes, status: record.status } };
  } catch (error) {
    if (isDuplicateKeyError(error)) return { allowed: false as const, reason: "duplicate" as const };
    throw error;
  }
}

export async function archiveSubcontractor(organizationId: string, subcontractorId: string) {
  const access = await authorizeCurrentTenantAccess(organizationId, "organization:manage");
  if (!access.allowed) return access;
  if (!Types.ObjectId.isValid(subcontractorId)) return { allowed: false as const, reason: "not_found" as const };
  const auth = await requireSession();
  if (!auth.authenticated) return { allowed: false as const, reason: "unauthenticated" as const };
  const result = await recordsRepository.archiveSubcontractorRecord(access.organizationId, subcontractorId, auth.user.id);
  return result.modifiedCount ? { allowed: true as const } : { allowed: false as const, reason: "not_found" as const };
}

export async function listWorkers(organizationId: string, search = "", status: "active" | "archived" = "active") {
  const access = await authorizeCurrentTenantAccess(organizationId, "organization:read");
  if (!access.allowed) return access;
  const subcontractors = await recordsRepository.findSubcontractorsForWorkers(access.organizationId);
  const subcontractorById = new Map(subcontractors.map((item) => [item._id.toString(), item]));
  const activeCompanyIds = subcontractors.filter((item) => item.status === "active").map((item) => item._id);
  const archivedCompanyIds = subcontractors.filter((item) => item.status === "archived").map((item) => item._id);
  const statusFilter = status === "active"
    ? { status: "active", subcontractorId: { $in: activeCompanyIds } }
    : { $or: [{ status: "archived" }, { subcontractorId: { $in: archivedCompanyIds } }] };
  const filter = {
    organizationId: access.organizationId,
    ...statusFilter,
    ...(search ? { $or: [
      { name: { $regex: escapeRegex(search), $options: "i" } },
      { trade: { $regex: escapeRegex(search), $options: "i" } },
      { role: { $regex: escapeRegex(search), $options: "i" } },
    ] } : {}),
  };
  const records = await recordsRepository.findWorkers(filter);
  return {
    allowed: true as const,
    records: records.flatMap((record) => {
      const company = subcontractorById.get(record.subcontractorId.toString());
      if (!company) return [];
      return [{ id: record._id.toString(), name: record.name, trade: record.trade, role: record.role,
        companyId: record.subcontractorId.toString(), company: company.name,
        status: company.status === "active" && record.status === "active" ? "Active" as const : "Archived" as const }];
    }),
  };
}

export async function createWorker(organizationId: string, input: WorkerInput) {
  const access = await authorizeCurrentTenantAccess(organizationId, "organization:manage");
  if (!access.allowed) return access;
  const auth = await requireSession();
  if (!auth.authenticated) return { allowed: false as const, reason: "unauthenticated" as const };
  const company = await recordsRepository.findActiveSubcontractor(access.organizationId, input.subcontractorId);
  if (!company) return { allowed: false as const, reason: "subcontractor_not_found" as const };
  try {
    const record = await recordsRepository.createWorkerRecord({
      ...input, organizationId: access.organizationId, normalizedName: normalizeName(input.name),
      createdBy: auth.user.id, updatedBy: auth.user.id,
    });
    return { allowed: true as const, record: { id: record.id, name: record.name, trade: record.trade, role: record.role, companyId: company._id.toString(), company: company.name, status: "Active" as const } };
  } catch (error) {
    if (isDuplicateKeyError(error)) return { allowed: false as const, reason: "duplicate" as const };
    throw error;
  }
}

export async function updateWorker(organizationId: string, workerId: string, input: WorkerUpdate) {
  const access = await authorizeCurrentTenantAccess(organizationId, "organization:manage");
  if (!access.allowed) return access;
  if (!Types.ObjectId.isValid(workerId)) return { allowed: false as const, reason: "not_found" as const };
  const auth = await requireSession();
  if (!auth.authenticated) return { allowed: false as const, reason: "unauthenticated" as const };
  const current = await recordsRepository.findActiveWorkerSubcontractor(access.organizationId, workerId);
  if (!current) return { allowed: false as const, reason: "not_found" as const };
  const subcontractorId = input.subcontractorId ?? current.subcontractorId.toString();
  const company = await recordsRepository.findActiveSubcontractor(access.organizationId, subcontractorId);
  if (!company) return { allowed: false as const, reason: "subcontractor_not_found" as const };
  const update: Record<string, unknown> = { ...input, updatedBy: auth.user.id, subcontractorId: company._id };
  if (input.name !== undefined) update.normalizedName = normalizeName(input.name);
  try {
    const record = await recordsRepository.updateWorkerRecord(access.organizationId, workerId, update);
    if (!record) return { allowed: false as const, reason: "not_found" as const };
    return { allowed: true as const, record: { id: record._id.toString(), name: record.name, trade: record.trade, role: record.role, companyId: company._id.toString(), company: company.name, status: "Active" as const } };
  } catch (error) {
    if (isDuplicateKeyError(error)) return { allowed: false as const, reason: "duplicate" as const };
    throw error;
  }
}

export async function archiveWorker(organizationId: string, workerId: string) {
  const access = await authorizeCurrentTenantAccess(organizationId, "organization:manage");
  if (!access.allowed) return access;
  if (!Types.ObjectId.isValid(workerId)) return { allowed: false as const, reason: "not_found" as const };
  const auth = await requireSession();
  if (!auth.authenticated) return { allowed: false as const, reason: "unauthenticated" as const };
  const result = await recordsRepository.archiveWorkerRecord(access.organizationId, workerId, auth.user.id);
  return result.modifiedCount ? { allowed: true as const } : { allowed: false as const, reason: "not_found" as const };
}

export async function listRequirementTemplates(organizationId: string) {
  const access = await authorizeCurrentTenantAccess(organizationId, "compliance:read");
  if (!access.allowed) return access;
  const auth = await requireSession();
  if (!auth.authenticated) return { allowed: false as const, reason: "unauthenticated" as const };
  const tenantId = new Types.ObjectId(access.organizationId);
  if (access.role === "contractor_admin") {
    for (const template of starterTemplates) {
      try {
        await recordsRepository.ensureStarterTemplate(tenantId, template.trade, normalizeName(template.trade), template.requirements, auth.user.id);
      } catch (error) {
        if (!isDuplicateKeyError(error)) throw error;
      }
    }
  }
  const [templates, subcontractors] = await Promise.all([
    recordsRepository.findRequirementTemplates(access.organizationId),
    recordsRepository.countActiveSubcontractorsByTrade(tenantId),
  ]);
  const companyCounts = new Map(subcontractors.map((item) => [normalizeName(String(item._id)), item.count as number]));
  return {
    allowed: true as const,
    templates: templates.map((item) => ({
      id: item._id.toString(), trade: item.trade, isStarter: item.isStarter,
      requirements: item.requirements.map((requirement) => ({
        id: requirement._id.toString(), name: requirement.name, type: requirement.type,
        noExpiry: requirement.noExpiry, renewalMonths: requirement.renewalMonths,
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
      organizationId: access.organizationId, trade: input.trade,
      normalizedTrade: normalizeName(input.trade), requirements: [], isStarter: false,
      updatedBy: auth.user.id,
    });
    return { allowed: true as const, template: { id: template.id, trade: template.trade, isStarter: template.isStarter, requirements: [], usedBy: 0 } };
  } catch (error) {
    if (isDuplicateKeyError(error)) return { allowed: false as const, reason: "duplicate" as const };
    throw error;
  }
}

export async function updateRequirementTemplate(organizationId: string, templateId: string, input: RequirementTemplateUpdate) {
  const access = await authorizeCurrentTenantAccess(organizationId, "compliance:manage");
  if (!access.allowed) return access;
  if (!Types.ObjectId.isValid(templateId)) return { allowed: false as const, reason: "not_found" as const };
  const auth = await requireSession();
  if (!auth.authenticated) return { allowed: false as const, reason: "unauthenticated" as const };
  const template = await recordsRepository.updateRequirementTemplateRecord(access.organizationId, templateId, { requirements: input.requirements, updatedBy: auth.user.id });
  if (!template) return { allowed: false as const, reason: "not_found" as const };
  return { allowed: true as const, template: {
    id: template._id.toString(), trade: template.trade, isStarter: template.isStarter,
    requirements: template.requirements.map((requirement) => ({
      id: requirement._id.toString(), name: requirement.name, type: requirement.type,
      noExpiry: requirement.noExpiry, renewalMonths: requirement.renewalMonths,
    })),
  } };
}

function isDuplicateKeyError(error: unknown): error is { code: number } {
  return typeof error === "object" && error !== null && "code" in error && error.code === 11000;
}

function escapeRegex(value: string) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}
