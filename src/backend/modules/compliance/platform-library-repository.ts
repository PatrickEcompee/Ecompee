import "server-only";

import { PlatformRequirementTemplate } from "./platform-library-model";
import { starterTemplates } from "./starter-templates";
import { normalizeName } from "@/backend/modules/shared/record-utils";

export async function ensurePlatformRequirementSeeds(actorId: string) {
  for (const template of starterTemplates) {
    await PlatformRequirementTemplate.updateOne(
      { normalizedTrade: normalizeName(template.trade) },
      {
        $setOnInsert: {
          trade: template.trade,
          normalizedTrade: normalizeName(template.trade),
          requirements: template.requirements.map((item) => ({
            ...item,
            scope: item.type === "Insurance" || item.type === "Other record" ? "company" : "worker",
          })),
          updatedBy: actorId,
          active: true,
        },
      },
      { upsert: true },
    ).exec();
  }
  return listPlatformRequirementTemplates();
}

export const listPlatformRequirementTemplates = () =>
  PlatformRequirementTemplate.find({ active: true }).sort({ trade: 1 }).lean().exec();

export const findPlatformRequirementTemplate = (normalizedTrade: string) =>
  PlatformRequirementTemplate.findOne({ normalizedTrade }).exec();

export const upsertPlatformRequirementTemplate = (
  normalizedTrade: string,
  values: Record<string, unknown>,
) =>
  PlatformRequirementTemplate.findOneAndUpdate(
    { normalizedTrade },
    { $set: values },
    { upsert: true, new: true, runValidators: true, setDefaultsOnInsert: true },
  )
    .lean()
    .exec();

export const updatePlatformRequirementTemplate = (
  templateId: string,
  values: Record<string, unknown>,
) =>
  PlatformRequirementTemplate.findOneAndUpdate(
    { _id: templateId },
    { $set: values },
    { new: true, runValidators: true },
  )
    .lean()
    .exec();

export const archivePlatformRequirementTemplate = (templateId: string) =>
  PlatformRequirementTemplate.updateOne(
    { _id: templateId, active: true },
    { $set: { active: false } },
  ).exec();
