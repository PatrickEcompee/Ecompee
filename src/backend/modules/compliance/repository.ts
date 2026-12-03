import "server-only";

import { Types } from "mongoose";
import { Subcontractor } from "@/backend/modules/subcontractors/model";
import { RequirementTemplate } from "./model";
export const ensureIndustryTemplate = (
  organizationId: Types.ObjectId,
  industry: string,
  actorId: string,
) =>
  RequirementTemplate.updateOne(
    { organizationId, industry },
    {
      $setOnInsert: {
        organizationId,
        industry,
        requirements: [],
        isStarter: false,
        updatedBy: actorId,
      },
    },
    { upsert: true },
  ).exec();

export const clearUneditedStarterRequirements = (
  organizationId: Types.ObjectId,
  industries: string[],
  actorId: string,
) =>
  RequirementTemplate.updateMany(
    { organizationId, industry: { $in: industries }, isStarter: true },
    { $set: { requirements: [], isStarter: false, updatedBy: actorId } },
  ).exec();

export const findRequirementTemplates = (organizationId: string) =>
  RequirementTemplate.find({ organizationId }).sort({ industry: 1 }).lean().exec();

export const countActiveSubcontractorsByIndustry = (organizationId: Types.ObjectId) =>
  Subcontractor.aggregate([
    { $match: { organizationId, status: "active" } },
    { $group: { _id: "$industry", count: { $sum: 1 } } },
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
    { returnDocument: "after", runValidators: true },
  )
    .lean()
    .exec();
