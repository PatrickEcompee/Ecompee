import "server-only";

import { Types } from "mongoose";
import { requireSession } from "@/backend/auth/session";
import { authorizeCurrentTenantAccess } from "@/backend/security/tenant-access";
import * as recordsRepository from "./repository";
import { resolveIndustryForOrganization } from "@/backend/modules/compliance/service";
import {
  escapeRegex,
  isDuplicateKeyError,
  normalizeName,
} from "@/backend/modules/shared/record-utils";
import type { z } from "zod";
import type { subcontractorInputSchema } from "@/backend/modules/records/validation";

type SubcontractorInput = z.infer<typeof subcontractorInputSchema>;
export async function listSubcontractors(
  organizationId: string,
  search = "",
  status: "active" | "archived" = "active",
) {
  const access = await authorizeCurrentTenantAccess(organizationId, "organization:read");
  if (!access.allowed) return access;

  const [records, workerCounts] = await Promise.all([
    recordsRepository.findSubcontractors(
      access.organizationId,
      status,
      search,
      escapeRegex(search),
    ),
    recordsRepository.countActiveWorkersBySubcontractor(access.organizationId),
  ]);
  const counts = new Map(workerCounts.map((item) => [String(item._id), item.count as number]));
  return {
    allowed: true as const,
    records: records.map((record) => ({
      id: record._id.toString(),
      name: record.name,
      industry: record.industry,
      contact: record.contact,
      email: record.email,
      phone: record.phone,
      address: record.address,
      notes: record.notes,
      status: record.status,
      workers: counts.get(record._id.toString()) ?? 0,
    })),
  };
}

export async function createSubcontractor(organizationId: string, input: SubcontractorInput) {
  const access = await authorizeCurrentTenantAccess(organizationId, "organization:manage");
  if (!access.allowed) return access;
  const auth = await requireSession();
  if (!auth.authenticated) return { allowed: false as const, reason: "unauthenticated" as const };
  const industry = await resolveIndustryForOrganization(access.organizationId, input.industry);
  if (!industry)
    return { allowed: false as const, reason: "invalid_industry" as const };
  try {
    const record = await recordsRepository.createSubcontractorRecord({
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
        contact: record.contact,
        email: record.email,
        phone: record.phone,
        address: record.address,
        notes: record.notes,
        status: record.status,
        workers: 0,
      },
    };
  } catch (error) {
    if (isDuplicateKeyError(error))
      return { allowed: false as const, reason: "duplicate" as const };
    throw error;
  }
}

export async function updateSubcontractor(
  organizationId: string,
  subcontractorId: string,
  input: Partial<SubcontractorInput>,
) {
  const access = await authorizeCurrentTenantAccess(organizationId, "organization:manage");
  if (!access.allowed) return access;
  if (!Types.ObjectId.isValid(subcontractorId))
    return { allowed: false as const, reason: "not_found" as const };
  const auth = await requireSession();
  if (!auth.authenticated) return { allowed: false as const, reason: "unauthenticated" as const };
  const industry = input.industry
    ? await resolveIndustryForOrganization(access.organizationId, input.industry, true)
    : undefined;
  if (input.industry && !industry) return { allowed: false as const, reason: "invalid_industry" as const };
  if (industry && !(await resolveIndustryForOrganization(access.organizationId, input.industry!))) {
    const current = await recordsRepository.findSubcontractorIndustry(access.organizationId, subcontractorId);
    if (current?.industry !== industry)
      return { allowed: false as const, reason: "invalid_industry" as const };
  }
  const update: Record<string, unknown> = { ...input, updatedBy: auth.user.id };
  if (industry) update.industry = industry;
  if (input.name !== undefined) update.normalizedName = normalizeName(input.name);
  try {
    const record = await recordsRepository.updateSubcontractorRecord(
      access.organizationId,
      subcontractorId,
      update,
    );
    if (!record) return { allowed: false as const, reason: "not_found" as const };
    return {
      allowed: true as const,
      record: {
        id: record._id.toString(),
        name: record.name,
        industry: record.industry,
        contact: record.contact,
        email: record.email,
        phone: record.phone,
        address: record.address,
        notes: record.notes,
        status: record.status,
      },
    };
  } catch (error) {
    if (isDuplicateKeyError(error))
      return { allowed: false as const, reason: "duplicate" as const };
    throw error;
  }
}

export async function archiveSubcontractor(organizationId: string, subcontractorId: string) {
  const access = await authorizeCurrentTenantAccess(organizationId, "organization:manage");
  if (!access.allowed) return access;
  if (!Types.ObjectId.isValid(subcontractorId))
    return { allowed: false as const, reason: "not_found" as const };
  const auth = await requireSession();
  if (!auth.authenticated) return { allowed: false as const, reason: "unauthenticated" as const };
  const result = await recordsRepository.archiveSubcontractorRecord(
    access.organizationId,
    subcontractorId,
    auth.user.id,
  );
  return result.modifiedCount
    ? { allowed: true as const }
    : { allowed: false as const, reason: "not_found" as const };
}
