import { emailSchema } from "@/shared/validations/auth";
import { requestPasswordReset } from "@/backend/auth/password-reset";
import { apiError, apiSuccess } from "@/backend/utils/api-response";
import { selfServiceUnavailable } from "@/backend/auth/self-service-availability";
export const runtime = "nodejs";
export async function POST(request: Request) {
  const unavailable = selfServiceUnavailable();
  if (unavailable) return unavailable;
  let input: unknown;
  try {
    input = await request.json();
  } catch {
    return apiError("VALIDATION_ERROR", "Invalid request.", 400);
  }
  const parsed = emailSchema.safeParse((input as { email?: unknown })?.email);
  if (!parsed.success) return apiError("VALIDATION_ERROR", "Enter a valid email address.", 400);
  try {
    await requestPasswordReset(parsed.data);
    return apiSuccess({ message: "If an account exists, a reset link will be sent." });
  } catch {
    return apiError("SERVICE_UNAVAILABLE", "Password reset is temporarily unavailable.", 503);
  }
}
