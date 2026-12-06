import { apiRequest, jsonBody } from "@/frontend/lib/api-client";
import type {
  AuditAction,
  AuditCategory,
  AuditRange,
  AuditTargetType,
} from "@/shared/constants/audit";
import type { ReminderStage } from "@/shared/constants/reminders";
import type { UploadRules } from "@/shared/constants/uploads";
import { apiRoutes } from "@/shared/routes/api";
import type {
  ReminderSettingsInput,
  UploadSettingsInput,
} from "@/shared/validations/platform-settings";

export type PlatformSettings = {
  uploads: UploadRules;
  reminders: { stages: ReminderStage[] };
};

export type AuditLogRow = {
  id: string;
  occurredAt: string;
  action: AuditAction;
  category: AuditCategory;
  actorName: string;
  organizationName: string | null;
  targetType: AuditTargetType;
};

export function getPlatformSettings() {
  return apiRequest<PlatformSettings>(apiRoutes.admin.settings, { cache: "no-store" });
}

export function saveUploadSettings(input: UploadSettingsInput) {
  return apiRequest<PlatformSettings>(apiRoutes.admin.uploadSettings, {
    method: "PUT",
    body: jsonBody(input),
  });
}

export function saveReminderSettings(input: ReminderSettingsInput) {
  return apiRequest<PlatformSettings>(apiRoutes.admin.reminderSettings, {
    method: "PUT",
    body: jsonBody(input),
  });
}

export function listAuditLog(range: AuditRange) {
  return apiRequest<{ total: number; rows: AuditLogRow[] }>(apiRoutes.admin.auditLogs(range), {
    cache: "no-store",
  });
}
