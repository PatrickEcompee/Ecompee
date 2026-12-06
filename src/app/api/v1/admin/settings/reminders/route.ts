import { updateReminderSettings } from "@/backend/modules/platform-settings/service";
import { platformAccessErrorResponse } from "@/backend/security/platform-access";
import { apiError, apiSuccess } from "@/backend/utils/api-response";
import { reminderSettingsInputSchema } from "@/shared/validations/platform-settings";

export const runtime = "nodejs";

export async function PUT(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return apiError("VALIDATION_ERROR", "Invalid request body.", 400);
  }
  const parsed = reminderSettingsInputSchema.safeParse(body);
  if (!parsed.success)
    return apiError(
      "VALIDATION_ERROR",
      parsed.error.issues[0]?.message ?? "Check the reminder settings.",
      400,
    );
  try {
    const result = await updateReminderSettings(parsed.data);
    if (!result.allowed) return platformAccessErrorResponse(result);
    return apiSuccess(result.settings);
  } catch {
    return apiError("SERVICE_UNAVAILABLE", "Reminder settings could not be saved.", 503);
  }
}
