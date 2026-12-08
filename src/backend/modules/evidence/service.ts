import "server-only";

import { Types } from "mongoose";
import { requireSession } from "@/backend/auth/session";
import { sharedWorkers, Worker } from "@/backend/modules/workers/model";
import { Subcontractor } from "@/backend/modules/subcontractors/model";
import { RequirementTemplate } from "@/backend/modules/compliance/model";
import { authorizeCurrentTenantAccess } from "@/backend/security/tenant-access";
import type { EvidenceMetadataRecord } from "./model";
import * as repository from "./repository";
import type { z } from "zod";
import type { evidenceMetadataInputSchema } from "@/backend/modules/records/validation";

type EvidenceMetadataInput = z.infer<typeof evidenceMetadataInputSchema>;

function serialize(item: EvidenceMetadataRecord & { _id: Types.ObjectId }) {
  return {
    id: item._id.toString(),
    ownerType: item.ownerType,
    subcontractorId: item.subcontractorId.toString(),
    workerId: item.workerId?.toString() ?? null,
    requirementId: item.requirementId.toString(),
    requirementName: item.requirementName,
    industry: item.industry ?? "construction",
    issuer: item.issuer,
    certificateNumber: item.certificateNumber,
    issueDate: item.issueDate,
    noExpiry: item.noExpiry ?? false,
    expiryDate: item.expiryDate,
  };
}

export async function listEvidenceMetadata(
  organizationId: string,
  ownerType: "company" | "worker",
  ownerId: string,
) {
  const access = await authorizeCurrentTenantAccess(organizationId, "documents:read");
  if (!access.allowed) return access;
  if (!Types.ObjectId.isValid(ownerId))
    return { allowed: false as const, reason: "not_found" as const };
  const ownerFilter =
    ownerType === "company"
      ? { _id: ownerId, organizationId: access.organizationId }
      : { _id: ownerId, organizationId: access.organizationId };
  const owner =
    ownerType === "company"
      ? await Subcontractor.findOne(ownerFilter).select("_id").lean().exec()
      : await Worker.findOne({ ...ownerFilter, ...sharedWorkers }).select("_id").lean().exec();
  if (!owner) return { allowed: false as const, reason: "not_found" as const };
  const filter =
    ownerType === "company"
      ? { organizationId: access.organizationId, subcontractorId: ownerId, ownerType }
      : { organizationId: access.organizationId, workerId: ownerId, ownerType };
  const records = await repository.findEvidenceMetadata(filter);
  return { allowed: true as const, records: records.map(serialize) };
}

export async function createEvidenceMetadata(organizationId: string, input: EvidenceMetadataInput) {
  const access = await authorizeCurrentTenantAccess(organizationId, "compliance:manage");
  if (!access.allowed) return access;
  const auth = await requireSession();
  if (!auth.authenticated) return { allowed: false as const, reason: "unauthenticated" as const };
  const { ownerType, subcontractorId, workerId, requirementId } = input;
  const subcontractor = await Subcontractor.findOne({
    _id: subcontractorId,
    organizationId: access.organizationId,
    status: "active",
  })
    .select("_id industry")
    .lean()
    .exec();
  if (!subcontractor) return { allowed: false as const, reason: "not_found" as const };

  let expectedScope: "company" | "worker" = "company";
  let ownerIndustry = subcontractor.industry;
  let workerObjectId: Types.ObjectId | undefined;
  if (ownerType === "worker") {
    if (!workerId) return { allowed: false as const, reason: "invalid_owner" as const };
    const worker = await Worker.findOne({
      _id: workerId,
      organizationId: access.organizationId,
      subcontractorId,
      status: "active",
      ...sharedWorkers,
    })
      .select("_id industry")
      .lean()
      .exec();
    if (!worker) return { allowed: false as const, reason: "not_found" as const };
    expectedScope = "worker";
    ownerIndustry = worker.industry;
    workerObjectId = worker._id;
  }

  const template = await RequirementTemplate.findOne({
    organizationId: access.organizationId,
    "requirements._id": requirementId,
  })
    .select("industry requirements")
    .lean()
    .exec();
  const requirement = template?.requirements.find((item) => item._id.toString() === requirementId);
  if (!requirement || requirement.scope !== expectedScope)
    return { allowed: false as const, reason: "requirement_not_found" as const };
  if (template?.industry !== ownerIndustry)
    return { allowed: false as const, reason: "requirement_not_found" as const };
  const record = await repository.createEvidenceMetadataRecord({
    organizationId: new Types.ObjectId(access.organizationId),
    ownerType,
    subcontractorId: subcontractor._id,
    ...(workerObjectId ? { workerId: workerObjectId } : {}),
    requirementId: new Types.ObjectId(requirementId),
    requirementName: requirement.name,
    industry: ownerIndustry,
    issuer: input.issuer,
    certificateNumber: input.certificateNumber,
    issueDate: input.issueDate,
    noExpiry: input.noExpiry,
    expiryDate: input.expiryDate,
    createdBy: auth.user.id,
    updatedBy: auth.user.id,
  });
  return { allowed: true as const, record: serialize(record) };
}
