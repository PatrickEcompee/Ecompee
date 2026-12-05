import { getMyProfile, updateMyProfile, UserProfileServiceError } from "@/backend/modules/users/service";
import { apiError, apiSuccess } from "@/backend/utils/api-response";
import { profileUpdateSchema } from "@/shared/validations/profile";

export const runtime = "nodejs";

function serviceError(error: unknown): Response {
  if (error instanceof UserProfileServiceError) {
    if (error.reason === "unauthenticated") {
      return apiError("UNAUTHENTICATED", "Authentication is required.", 401);
    }
    return apiError("SERVICE_UNAVAILABLE", "The profile is temporarily unavailable.", 503);
  }
  return apiError("SERVICE_UNAVAILABLE", "The profile is temporarily unavailable.", 503);
}

export async function GET() {
  try {
    return apiSuccess(await getMyProfile());
  } catch (error) {
    return serviceError(error);
  }
}

export async function PATCH(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return apiError("VALIDATION_ERROR", "Invalid request.", 400);
  }
  const parsed = profileUpdateSchema.safeParse(body);
  if (!parsed.success) {
    return apiError("VALIDATION_ERROR", "Check your profile details and try again.", 400);
  }
  try {
    return apiSuccess(await updateMyProfile(parsed.data));
  } catch (error) {
    return serviceError(error);
  }
}
