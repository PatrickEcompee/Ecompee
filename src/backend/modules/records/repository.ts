import "server-only";

import { Types } from "mongoose";
import { Subcontractor } from "@/backend/modules/records/models/subcontractor";
import { Worker } from "@/backend/modules/records/models/worker";
import { RequirementTemplate } from "@/backend/modules/records/models/requirement-template";

export const findSubcontractors = (
  organizationId: string,
  status: "active" | "archived",
  search: string,
  escapedSearch: string,
) =>
  Subcontractor.find({
    organizationId,
    status,
    ...(search
      ? {
          $or: [
            { name: { $regex: escapedSearch, $options: "i" } },
            { contact: { $regex: escapedSearch, $options: "i" } },
            { email: { $regex: escapedSearch, $options: "i" } },
          ],
        }
      : {}),
  })
    .sort({ name: 1 })
    .limit(200)
    .lean()
    .exec();

export const countActiveWorkersBySubcontractor = (organizationId: string) =>
  Worker.aggregate([
    { $match: { organizationId: new Types.ObjectId(organizationId), status: "active" } },
    { $group: { _id: "$subcontractorId", count: { $sum: 1 } } },
  ]);

export const createSubcontractorRecord = (values: Record<string, unknown>) =>
  Subcontractor.create(values);

export const updateSubcontractorRecord = (
  organizationId: string,
  id: string,
  values: Record<string, unknown>,
) =>
  Subcontractor.findOneAndUpdate({ _id: id, organizationId, status: "active" }, values, {
    new: true,
    runValidators: true,
  })
    .lean()
    .exec();

export const archiveSubcontractorRecord = (organizationId: string, id: string, actorId: string) =>
  Subcontractor.updateOne(
    { _id: id, organizationId, status: "active" },
    { $set: { status: "archived", updatedBy: actorId } },
  ).exec();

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
    .select("subcontractorId")
    .lean()
    .exec();

export const updateWorkerRecord = (
  organizationId: string,
  workerId: string,
  values: Record<string, unknown>,
) =>
  Worker.findOneAndUpdate({ _id: workerId, organizationId, status: "active" }, values, {
    new: true,
    runValidators: true,
  })
    .lean()
    .exec();

export const archiveWorkerRecord = (organizationId: string, workerId: string, actorId: string) =>
  Worker.updateOne(
    { _id: workerId, organizationId, status: "active" },
    { $set: { status: "archived", updatedBy: actorId } },
  ).exec();

export const ensureStarterTemplate = (
  organizationId: Types.ObjectId,
  trade: string,
  normalizedTrade: string,
  requirements: unknown,
  actorId: string,
) =>
  RequirementTemplate.updateOne(
    { organizationId, normalizedTrade },
    {
      $setOnInsert: {
        organizationId,
        trade,
        normalizedTrade,
        requirements,
        isStarter: true,
        updatedBy: actorId,
      },
    },
    { upsert: true },
  ).exec();

export const findRequirementTemplates = (organizationId: string) =>
  RequirementTemplate.find({ organizationId }).sort({ trade: 1 }).lean().exec();

export const countActiveSubcontractorsByTrade = (organizationId: Types.ObjectId) =>
  Subcontractor.aggregate([
    { $match: { organizationId, status: "active" } },
    { $group: { _id: "$trade", count: { $sum: 1 } } },
  ]);

export const createRequirementTemplateRecord = (values: Record<string, unknown>) =>
  RequirementTemplate.create(values);

export const updateRequirementTemplateRecord = (
  organizationId: string,
  templateId: string,
  values: Record<string, unknown>,
) =>
  RequirementTemplate.findOneAndUpdate(
    { _id: templateId, organizationId },
    { $set: values },
    { new: true, runValidators: true },
  )
    .lean()
    .exec();
