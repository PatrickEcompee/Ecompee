import "server-only";

import {
  defaultReminderStages,
  reminderStageOptions,
  type ReminderStage,
} from "@/shared/constants/reminders";
import {
  defaultUploadRules,
  uploadSizeLimitsMb,
  uploadTypeOptions,
  type AllowedUploadType,
  type UploadRules,
} from "@/shared/constants/uploads";
import * as repository from "./repository";

type StoredSettings = Awaited<ReturnType<typeof repository.findPlatformSettings>>;

export function toUploadRules(stored: StoredSettings): UploadRules {
  const types = (stored?.uploads?.allowedTypes ?? []).filter((type): type is AllowedUploadType =>
    uploadTypeOptions.includes(type as AllowedUploadType),
  );
  const size = stored?.uploads?.maxFileSizeMb;
  return {
    allowedTypes: types.length
      ? uploadTypeOptions.filter((type) => types.includes(type))
      : [...defaultUploadRules.allowedTypes],
    maxFileSizeMb:
      Number.isInteger(size) && size! >= uploadSizeLimitsMb.min && size! <= uploadSizeLimitsMb.max
        ? size!
        : defaultUploadRules.maxFileSizeMb,
  };
}

export function toReminderStages(stored: StoredSettings): ReminderStage[] {
  const stages = (stored?.reminders?.stages ?? []).filter((stage): stage is ReminderStage =>
    (reminderStageOptions as readonly number[]).includes(stage),
  );
  return stages.length
    ? reminderStageOptions.filter((stage) => stages.includes(stage))
    : [...defaultReminderStages];
}

export async function getUploadRules() {
  return toUploadRules(await repository.findPlatformSettings());
}

export async function getReminderStages() {
  return toReminderStages(await repository.findPlatformSettings());
}
