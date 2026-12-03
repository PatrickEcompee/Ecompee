import "server-only";

import { Types } from "mongoose";
import { requireSession } from "@/backend/auth/session";
import { authorizeCurrentTenantAccess } from "@/backend/security/tenant-access";
import * as recordsRepository from "./repository";
import { resolveIndustryForOrganization } from "@/backend/modules/compliance/service";
import {
  isDuplicateKeyError,
  normalizeName,
  escapeRegex,
} from "@/backend/modules/shared/record-utils";
import type { z } from "zod";
import type { workerInputSchema, workerUpdateSchema } from "@/backend/modules/records/validation";

type WorkerInput = z.infer<typeof workerInputSchema>;
type WorkerUpdate = z.infer<typeof workerUpdateSchema>;
export async function listWorkers(
  organizationId: string,
  search = "",
  status: "active" | "archived" = "active",
) {
  const access = await authorizeCurrentTenantAccess(organizationId, "organization:read");
  if (!access.allowed) return access;
  const subcontractors = await recordsRepository.findSubcontractorsForWorkers(
    access.organizationId,
  );
  const subcontractorById = new Map(subcontractors.map((item) => [item._id.toString(), item]));
  const activeCompanyIds = subcontractors
    .filter((item) => item.status === "active")
    .map((item) => item._id);
  const archivedCompanyIds = subcontractors
    .filter((item) => item.status === "archived")
    .map((item) => item._id);
  const statusFilter =
    status === "active"
      ? { status: "active", subcontractorId: { $in: activeCompanyIds } }
      : { $or: [{ status: "archived" }, { subcontractorId: { $in: archivedCompanyIds } }] };
  const filter = {
    organizationId: access.organizationId,
    ...statusFilter,
    ...(search
      ? {
          $or: [
            { name: { $regex: escapeRegex(search), $options: "i" } },
            { industry: { $regex: escapeRegex(search), $options: "i" } },
            { role: { $regex: escapeRegex(search), $options: "i" } },
          ],
        }
      : {}),
  };
  const records = await recordsRepository.findWorkers(filter);
  return {
    allowed: true as const,
    records: records.flatMap((record) => {
      const company = subcontractorById.get(record.subcontractorId.toString());
      if (!company) return [];
      return [
        {
          id: record._id.toString(),
          name: record.name,
          industry: record.industry,
          role: record.role,
          companyId: record.subcontractorId.toString(),
          company: company.name,
          status:
            company.status === "active" && record.status === "active"
              ? ("Active" as const)
              : ("Archived" as const),
        },
      ];
    }),
  };
}

export async function createWorker(organizationId: string, input: WorkerInput) {
  const access = await authorizeCurrentTenantAccess(organizationId, "organization:manage");
  if (!access.allowed) return access;
  const auth = await requireSession();
  if (!auth.authenticated) return { allowed: false as const, reason: "unauthenticated" as const };
  const industry = await resolveIndustryForOrganization(access.organizationId, input.industry);
  if (!industry)
    return { allowed: false as const, reason: "invalid_industry" as const };
  const company = await recordsRepository.findActiveSubcontractor(
    access.organizationId,
    input.subcontractorId,
  );
  if (!company) return { allowed: false as const, reason: "subcontractor_not_found" as const };
  try {
    const record = await recordsRepository.createWorkerRecord({
      ...input,
      industry,
      organizationId: access.organizationId,
      normalizedName: normalizeName(input.name),
      createdBy: auth.user.id,
      updatedBy: auth.user.id,
    });
    return {
      allowed: true as const,
      record: {
        id: record.id,
        name: record.name,
        industry: record.industry,
        role: record.role,
        companyId: company._id.toString(),
        company: company.name,
        status: "Active" as const,
      },
    };
  } catch (error) {
    if (isDuplicateKeyError(error))
      return { allowed: false as const, reason: "duplicate" as const };
    throw error;
  }
}

export async function updateWorker(organizationId: string, workerId: string, input: WorkerUpdate) {
  const access = await authorizeCurrentTenantAccess(organizationId, "organization:manage");
  if (!access.allowed) return access;
  if (!Types.ObjectId.isValid(workerId))
    return { allowed: false as const, reason: "not_found" as const };
  const auth = await requireSession();
  if (!auth.authenticated) return { allowed: false as const, reason: "unauthenticated" as const };
  const current = await recordsRepository.findActiveWorkerSubcontractor(
    access.organizationId,
    workerId,
  );
  if (!current) return { allowed: false as const, reason: "not_found" as const };
  const industry = input.industry
    ? await resolveIndustryForOrganization(access.organizationId, input.industry, true)
    : undefined;
  if (input.industry && !industry) return { allowed: false as const, reason: "invalid_industry" as const };
  if (industry && !(await resolveIndustryForOrganization(access.organizationId, input.industry!)) && current.industry !== industry)
    return { allowed: false as const, reason: "invalid_industry" as const };
  const subcontractorId = input.subcontractorId ?? current.subcontractorId.toString();
  const company = await recordsRepository.findActiveSubcontractor(
    access.organizationId,
    subcontractorId,
  );
  if (!company) return { allowed: false as const, reason: "subcontractor_not_found" as const };
  const update: Record<string, unknown> = {
    ...input,
    ...(industry ? { industry } : {}),
    updatedBy: auth.user.id,
    subcontractorId: company._id,
  };
  if (input.name !== undefined) update.normalizedName = normalizeName(input.name);
  try {
    const record = await recordsRepository.updateWorkerRecord(
      access.organizationId,
      workerId,
      update,
    );
    if (!record) return { allowed: false as const, reason: "not_found" as const };
    return {
      allowed: true as const,
      record: {
        id: record._id.toString(),
        name: record.name,
        industry: record.industry,
        role: record.role,
        companyId: company._id.toString(),
        company: company.name,
        status: "Active" as const,
      },
    };
  } catch (error) {
    if (isDuplicateKeyError(error))
      return { allowed: false as const, reason: "duplicate" as const };
    throw error;
  }
}

export async function archiveWorker(organizationId: string, workerId: string) {
  const access = await authorizeCurrentTenantAccess(organizationId, "organization:manage");
  if (!access.allowed) return access;
  if (!Types.ObjectId.isValid(workerId))
    return { allowed: false as const, reason: "not_found" as const };
  const auth = await requireSession();
  if (!auth.authenticated) return { allowed: false as const, reason: "unauthenticated" as const };
  const result = await recordsRepository.archiveWorkerRecord(
    access.organizationId,
    workerId,
    auth.user.id,
  );
  return result.modifiedCount
    ? { allowed: true as const }
    : { allowed: false as const, reason: "not_found" as const };
}
