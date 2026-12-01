import { z } from "zod";
import { registrationSchema } from "@/shared/validations/auth";
import { resetPassword } from "@/backend/auth/password-reset";
import { apiError, apiSuccess } from "@/backend/utils/api-response";
import { selfServiceUnavailable } from "@/backend/auth/self-service-availability";
export const runtime = "nodejs";
const schema = z.object({
  token: z.string().regex(/^[A-Za-z0-9_-]{43}$/),
  password: registrationSchema.shape.password,
});
export async function POST(request: Request) {
  const unavailable = selfServiceUnavailable();
  if (unavailable) return unavailable;
  let input: unknown;
  try {
    input = await request.json();
  } catch {
    return apiError("VALIDATION_ERROR", "Invalid request.", 400);
  }
  const parsed = schema.safeParse(input);
  if (!parsed.success) return apiError("VALIDATION_ERROR", "The link or password is invalid.", 400);
  try {
    if (!(await resetPassword(parsed.data.token, parsed.data.password)))
      return apiError("VALIDATION_ERROR", "This link is invalid or expired.", 400);
    return apiSuccess({ message: "Password updated. Please sign in." });
  } catch {
    return apiError("SERVICE_UNAVAILABLE", "Password reset is temporarily unavailable.", 503);
  }
}
