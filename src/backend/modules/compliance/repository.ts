import "server-only";

import { Types } from "mongoose";
import { Subcontractor } from "@/backend/modules/subcontractors/model";
import { RequirementTemplate } from "./model";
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
