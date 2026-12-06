import "server-only";

import { Types } from "mongoose";
import { recordAuditEvent } from "@/backend/modules/audit/service";
import { authorizePlatformSuperAdmin } from "@/backend/security/platform-access";
import { reminderStageOptions } from "@/shared/constants/reminders";
import { uploadTypeOptions } from "@/shared/constants/uploads";
import type {
  ReminderSettingsInput,
  UploadSettingsInput,
} from "@/shared/validations/platform-settings";
import * as repository from "./repository";
import { toReminderStages, toUploadRules } from "./rules";

function toSettings(stored: Awaited<ReturnType<typeof repository.findPlatformSettings>>) {
  return { uploads: toUploadRules(stored), reminders: { stages: toReminderStages(stored) } };
}

export type PlatformSettingsView = ReturnType<typeof toSettings>;

export async function getPlatformSettings() {
  const access = await authorizePlatformSuperAdmin();
  if (!access.allowed) return access;
  return {
    allowed: true as const,
    settings: toSettings(await repository.findPlatformSettings()),
  };
}

export async function updateUploadSettings(input: UploadSettingsInput) {
  const access = await authorizePlatformSuperAdmin();
  if (!access.allowed) return access;
  const stored = await repository.savePlatformSettings(
    {
      uploads: {
        allowedTypes: uploadTypeOptions.filter((type) => input.allowedTypes.includes(type)),
        maxFileSizeMb: input.maxFileSizeMb,
      },
    },
    new Types.ObjectId(access.userId),
  );
  await recordAuditEvent({
    action: "settings.uploads_updated",
    actorType: "user",
    actorUserId: access.userId,
    targetType: "platform_settings",
  });
  return { allowed: true as const, settings: toSettings(stored) };
}

export async function updateReminderSettings(input: ReminderSettingsInput) {
  const access = await authorizePlatformSuperAdmin();
  if (!access.allowed) return access;
  const stored = await repository.savePlatformSettings(
    { reminders: { stages: reminderStageOptions.filter((stage) => input.stages.includes(stage)) } },
    new Types.ObjectId(access.userId),
  );
  await recordAuditEvent({
    action: "settings.reminders_updated",
    actorType: "user",
    actorUserId: access.userId,
    targetType: "platform_settings",
  });
  return { allowed: true as const, settings: toSettings(stored) };
}
