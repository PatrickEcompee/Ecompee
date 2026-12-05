import { changeMyPassword, UserProfileServiceError } from "@/backend/modules/users/service";
import { apiError, apiSuccess } from "@/backend/utils/api-response";
import { changePasswordSchema } from "@/shared/validations/profile";

export const runtime = "nodejs";

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return apiError("VALIDATION_ERROR", "Invalid request.", 400);
  }
  const parsed = changePasswordSchema.safeParse(body);
  if (!parsed.success) {
    return apiError("VALIDATION_ERROR", "Check the password fields and try again.", 400);
  }

  try {
    await changeMyPassword(parsed.data);
    return apiSuccess({ message: "Password updated. Please sign in again." });
  } catch (error) {
    if (error instanceof UserProfileServiceError) {
      if (error.reason === "unauthenticated") {
        return apiError("UNAUTHENTICATED", "Authentication is required.", 401);
      }
      if (error.reason === "invalid_current_password") {
        return apiError("VALIDATION_ERROR", "The current password is incorrect.", 400);
      }
      if (error.reason === "password_changed_elsewhere") {
        return apiError("CONFLICT", "The password changed in another request. Sign in again.", 409);
      }
    }
    return apiError("SERVICE_UNAVAILABLE", "The password could not be changed right now.", 503);
  }
}
