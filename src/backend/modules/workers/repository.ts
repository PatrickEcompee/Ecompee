import "server-only";

import { Subcontractor } from "@/backend/modules/subcontractors/model";
import { Worker } from "./model";
export const findSubcontractorsForWorkers = (organizationId: string) =>
  Subcontractor.find({ organizationId }).select("name status").lean().exec();

export const findWorkers = (filter: Record<string, unknown>) =>
  Worker.find(filter).sort({ name: 1 }).limit(500).lean().exec();

export const findActiveSubcontractor = (organizationId: string, subcontractorId: string) =>
  Subcontractor.findOne({ _id: subcontractorId, organizationId, status: "active" })
    .select("_id name")
    .lean()
    .exec();

export const createWorkerRecord = (values: Record<string, unknown>) => Worker.create(values);

export const findActiveWorkerSubcontractor = (organizationId: string, workerId: string) =>
  Worker.findOne({ _id: workerId, organizationId, status: "active" })
    .select("subcontractorId industry")
    .lean()
    .exec();

export const updateWorkerRecord = (
  organizationId: string,
  workerId: string,
  values: Record<string, unknown>,
) =>
  Worker.findOneAndUpdate({ _id: workerId, organizationId, status: "active" }, values, {
    returnDocument: "after",
    runValidators: true,
  })
    .lean()
    .exec();

export const archiveWorkerRecord = (organizationId: string, workerId: string, actorId: string) =>
  Worker.updateOne(
    { _id: workerId, organizationId, status: "active" },
    { $set: { status: "archived", updatedBy: actorId } },
  ).exec();
