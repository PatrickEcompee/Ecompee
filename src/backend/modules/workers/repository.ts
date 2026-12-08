import "server-only";

import { Subcontractor } from "@/backend/modules/subcontractors/model";
import { DocumentRequest } from "@/backend/modules/requests/model";
import { EvidenceDocument } from "@/backend/modules/documents/model";
import { EvidenceMetadata } from "@/backend/modules/evidence/model";
import { TrainingEnquiry } from "@/backend/modules/training/model";
import { sharedWorkers, Worker } from "./model";
export const findSubcontractorsForWorkers = (organizationId: string) =>
  Subcontractor.find({ organizationId }).select("name status").lean().exec();

export const findWorkers = (filter: Record<string, unknown>) =>
  Worker.find({ ...filter, ...sharedWorkers }).sort({ name: 1 }).limit(500).lean().exec();

export const findActiveSubcontractor = (organizationId: string, subcontractorId: string) =>
  Subcontractor.findOne({ _id: subcontractorId, organizationId, status: "active" })
    .select("_id name")
    .lean()
    .exec();

export const createWorkerRecord = (values: Record<string, unknown>) => Worker.create(values);

export const findActiveWorkerSubcontractor = (organizationId: string, workerId: string) =>
  Worker.findOne({ _id: workerId, organizationId, status: "active", ...sharedWorkers })
    .select("subcontractorId industry")
    .lean()
    .exec();

export const updateWorkerRecord = (
  organizationId: string,
  workerId: string,
  values: Record<string, unknown>,
) =>
  Worker.findOneAndUpdate({ _id: workerId, organizationId, status: "active", ...sharedWorkers }, values, {
    returnDocument: "after",
    runValidators: true,
  })
    .lean()
    .exec();

export const archiveWorkerRecord = (organizationId: string, workerId: string, actorId: string) =>
  Worker.updateOne(
    { _id: workerId, organizationId, status: "active", ...sharedWorkers },
    { $set: { status: "archived", updatedBy: actorId } },
  ).exec();

export const findPortalWorkers = (organizationId: string, subcontractorId: string) =>
  Worker.find({ organizationId, subcontractorId })
    .select("name industry role status addedByPortal sharedWithCompany")
    .sort({ status: 1, name: 1 })
    .limit(500)
    .lean()
    .exec();

export const countPortalWorkers = (organizationId: string, subcontractorId: string) =>
  Worker.countDocuments({ organizationId, subcontractorId, addedByPortal: true }).exec();

const ownWorker = (organizationId: string, subcontractorId: string, workerId: string) => ({
  _id: workerId,
  organizationId,
  subcontractorId,
  addedByPortal: true,
  status: "active" as const,
});

export const findOwnPortalWorker = (
  organizationId: string,
  subcontractorId: string,
  workerId: string,
) =>
  Worker.findOne(ownWorker(organizationId, subcontractorId, workerId))
    .select("sharedWithCompany")
    .lean()
    .exec();

export const updateOwnPortalWorker = (
  organizationId: string,
  subcontractorId: string,
  workerId: string,
  values: Record<string, unknown>,
) =>
  Worker.updateOne(
    ownWorker(organizationId, subcontractorId, workerId),
    { $set: values },
    { runValidators: true },
  ).exec();

export const isWorkerInUse = async (organizationId: string, workerId: string) =>
  (
    await Promise.all([
      DocumentRequest.exists({ organizationId, "items.workerId": workerId }),
      EvidenceDocument.exists({ organizationId, workerId }),
      EvidenceMetadata.exists({ organizationId, workerId }),
      TrainingEnquiry.exists({ organizationId, workerId }),
    ])
  ).some(Boolean);
