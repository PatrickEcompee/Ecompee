import "server-only";

import { RequirementTemplate } from "@/backend/modules/compliance/model";
import { Organization } from "@/backend/modules/organizations/models/organization";
import { Subcontractor } from "@/backend/modules/subcontractors/model";
import { sharedWorkers, Worker } from "@/backend/modules/workers/model";
import { DocumentRequest } from "./model";

export const findActiveSubcontractor = (organizationId: string, subcontractorId: string) =>
  Subcontractor.findOne({ _id: subcontractorId, organizationId, status: "active" })
    .select("_id name email industry")
    .lean()
    .exec();

export const findActiveWorkers = (
  organizationId: string,
  subcontractorId: string,
  workerIds: string[],
) =>
  Worker.find({
    _id: { $in: workerIds },
    organizationId,
    subcontractorId,
    status: "active",
    ...sharedWorkers,
  })
    .select("_id name industry")
    .lean()
    .exec();

export const findRequirementTemplates = (organizationId: string, industries: string[]) =>
  RequirementTemplate.find({ organizationId, industry: { $in: industries } })
    .select("industry requirements")
    .lean()
    .exec();

export const findOrganizationName = (organizationId: string) =>
  Organization.findOne({ _id: organizationId, status: "active" }).select("name").lean().exec();
export const createDocumentRequestRecord = (values: Record<string, unknown>) =>
  DocumentRequest.create(values);

export const findDocumentRequests = (organizationId: string) =>
  DocumentRequest.find({ organizationId }).sort({ createdAt: -1 }).limit(500).lean().exec();

export const findDocumentRequest = (organizationId: string, requestId: string) =>
  DocumentRequest.findOne({ _id: requestId, organizationId }).lean().exec();

export const findSubcontractorNames = (organizationId: string, ids: string[]) =>
  Subcontractor.find({ organizationId, _id: { $in: ids } })
    .select("_id name")
    .lean()
    .exec();

export const findWorkerNames = (organizationId: string, ids: string[]) =>
  Worker.find({ organizationId, _id: { $in: ids } })
    .select("_id name")
    .lean()
    .exec();

export const revokeDocumentRequestRecord = (
  organizationId: string,
  requestId: string,
  actorId: string,
) =>
  DocumentRequest.findOneAndUpdate(
    { _id: requestId, organizationId, status: { $ne: "revoked" } },
    { $set: { status: "revoked", revokedAt: new Date(), updatedBy: actorId } },
    { returnDocument: "after" },
  )
    .lean()
    .exec();

export const reissueDocumentRequestRecord = (
  organizationId: string,
  requestId: string,
  values: { tokenHash: string; expiresAt: Date; actorId: string },
) =>
  DocumentRequest.findOneAndUpdate(
    { _id: requestId, organizationId, status: { $in: ["sent", "viewed", "revoked"] } },
    {
      $set: {
        tokenHash: values.tokenHash,
        expiresAt: values.expiresAt,
        status: "sent",
        updatedBy: values.actorId,
      },
      $unset: { revokedAt: "", viewedAt: "" },
    },
    { returnDocument: "after" },
  )
    .lean()
    .exec();

export const findDocumentRequestByTokenHash = (tokenHash: string) =>
  DocumentRequest.findOne({ tokenHash }).lean().exec();

export const findSubcontractorRequest = (
  organizationId: string,
  subcontractorId: string,
  requestId: string,
) => DocumentRequest.findOne({ _id: requestId, organizationId, subcontractorId }).lean().exec();

export const findSubcontractorRequests = (organizationId: string, subcontractorId: string) =>
  DocumentRequest.find({ organizationId, subcontractorId, status: { $ne: "revoked" } })
    .sort({ createdAt: -1 })
    .limit(100)
    .lean()
    .exec();

export const markDocumentRequestSubmitted = (organizationId: string, requestId: string) =>
  DocumentRequest.updateOne(
    { _id: requestId, organizationId, status: { $in: ["sent", "viewed"] } },
    { $set: { status: "submitted", submittedAt: new Date() } },
  ).exec();

export const markDocumentRequestViewed = (requestId: string) =>
  DocumentRequest.updateOne(
    { _id: requestId, status: "sent" },
    { $set: { status: "viewed", viewedAt: new Date() } },
  ).exec();
