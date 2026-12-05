import { disableMyMfa, UserMfaServiceError } from "@/backend/modules/users/service";
import { apiError, apiSuccess } from "@/backend/utils/api-response";
import { mfaFactorSchema } from "@/shared/validations/profile";

export const runtime = "nodejs";

export async function POST(request: Request) {
  let input: unknown;
  try {
    input = await request.json();
  } catch {
    return apiError("VALIDATION_ERROR", "Invalid request.", 400);
  }
  const parsed = mfaFactorSchema.safeParse(input);
  if (!parsed.success)
    return apiError("VALIDATION_ERROR", "Check the password and authenticator code.", 400);

  try {
    await disableMyMfa(parsed.data);
    return apiSuccess({ message: "MFA disabled. Please sign in again." });
  } catch (error) {
    if (error instanceof UserMfaServiceError) {
      if (error.reason === "unauthenticated")
        return apiError("UNAUTHENTICATED", "Authentication is required.", 401);
      if (error.reason === "forbidden")
        return apiError("FORBIDDEN", "MFA settings are not available for this account.", 403);
      if (error.reason === "rate_limited")
        return apiError("RATE_LIMITED", "Too many security checks. Try again later.", 429);
      if (error.reason === "invalid_current_password")
        return apiError("VALIDATION_ERROR", "The current password is incorrect.", 400);
      if (error.reason === "invalid_factor")
        return apiError(
          "VALIDATION_ERROR",
          "That authenticator or recovery code could not be verified.",
          400,
        );
    }
    return apiError("SERVICE_UNAVAILABLE", "MFA could not be disabled.", 503);
  }
}
