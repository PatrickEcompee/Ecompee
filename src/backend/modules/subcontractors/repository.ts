import "server-only";

import { Types } from "mongoose";
import { Subcontractor } from "./model";
import { Worker } from "@/backend/modules/workers/model";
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
