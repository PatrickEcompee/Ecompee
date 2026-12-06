import { getPlatformSettings } from "@/backend/modules/platform-settings/service";
import { platformAccessErrorResponse } from "@/backend/security/platform-access";
import { apiError, apiSuccess } from "@/backend/utils/api-response";

export const runtime = "nodejs";

export async function GET() {
  try {
    const result = await getPlatformSettings();
    if (!result.allowed) return platformAccessErrorResponse(result);
    return apiSuccess(result.settings);
  } catch {
    return apiError("SERVICE_UNAVAILABLE", "Platform settings could not be loaded.", 503);
  }
}
