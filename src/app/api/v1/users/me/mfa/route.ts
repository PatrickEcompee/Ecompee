import { getMyMfaStatus, UserMfaServiceError } from "@/backend/modules/users/service";
import { apiError, apiSuccess } from "@/backend/utils/api-response";

export const runtime = "nodejs";

export async function GET() {
  try {
    return apiSuccess(await getMyMfaStatus());
  } catch (error) {
    if (error instanceof UserMfaServiceError) {
      if (error.reason === "unauthenticated")
        return apiError("UNAUTHENTICATED", "Authentication is required.", 401);
      if (error.reason === "forbidden")
        return apiError("FORBIDDEN", "MFA settings are not available for this account.", 403);
    }
    return apiError("SERVICE_UNAVAILABLE", "MFA settings are temporarily unavailable.", 503);
  }
}
