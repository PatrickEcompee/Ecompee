import "server-only";

import { Types } from "mongoose";
import { requireSession } from "@/backend/auth/session";
import { Worker } from "@/backend/modules/workers/model";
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
    requirementType: item.requirementType,
    issuer: item.issuer,
    certificateNumber: item.certificateNumber,
    issueDate: item.issueDate,
    expiryDate: item.expiryDate,
  };
}

export async function listEvidenceMetadata(
  organizationId: string,
  ownerType: "company" | "worker",
  ownerId: string,
) {
  const access = await authorizeCurrentTenantAccess(organizationId, "compliance:read");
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
      : await Worker.findOne(ownerFilter).select("_id").lean().exec();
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
    .select("_id trade")
    .lean()
    .exec();
  if (!subcontractor) return { allowed: false as const, reason: "not_found" as const };

  let expectedScope: "company" | "worker" = "company";
  let ownerTrade = subcontractor.trade;
  let workerObjectId: Types.ObjectId | undefined;
  if (ownerType === "worker") {
    if (!workerId) return { allowed: false as const, reason: "invalid_owner" as const };
    const worker = await Worker.findOne({
      _id: workerId,
      organizationId: access.organizationId,
      subcontractorId,
      status: "active",
    })
      .select("_id trade")
      .lean()
      .exec();
    if (!worker) return { allowed: false as const, reason: "not_found" as const };
    expectedScope = "worker";
    ownerTrade = worker.trade;
    workerObjectId = worker._id;
  }

  const template = await RequirementTemplate.findOne({
    organizationId: access.organizationId,
    "requirements._id": requirementId,
  })
    .select("trade requirements")
    .lean()
    .exec();
  const requirement = template?.requirements.find((item) => item._id.toString() === requirementId);
  if (!requirement || requirement.scope !== expectedScope)
    return { allowed: false as const, reason: "requirement_not_found" as const };
  if (template?.trade.trim().toLowerCase() !== ownerTrade.trim().toLowerCase())
    return { allowed: false as const, reason: "requirement_not_found" as const };
  if (requirement.noExpiry && input.expiryDate)
    return { allowed: false as const, reason: "expiry_not_applicable" as const };

  const record = await repository.createEvidenceMetadataRecord({
    organizationId: new Types.ObjectId(access.organizationId),
    ownerType,
    subcontractorId: subcontractor._id,
    ...(workerObjectId ? { workerId: workerObjectId } : {}),
    requirementId: new Types.ObjectId(requirementId),
    requirementName: requirement.name,
    requirementType: requirement.type,
    issuer: input.issuer,
    certificateNumber: input.certificateNumber,
    issueDate: input.issueDate,
    expiryDate: input.expiryDate,
    createdBy: auth.user.id,
    updatedBy: auth.user.id,
  });
  return { allowed: true as const, record: serialize(record) };
}
