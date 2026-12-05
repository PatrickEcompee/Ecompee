import { randomUUID } from "node:crypto";
import { requireSession } from "@/backend/auth/session";
import { MfaResetError, runCompanyAdminMfaReset } from "@/backend/modules/security/service";
import { apiError, apiSuccess } from "@/backend/utils/api-response";
import { companyAdminMfaResetSchema } from "@/shared/validations/security";

export const runtime = "nodejs";

export async function POST(request: Request) {
  let input: unknown;
  try {
    input = await request.json();
  } catch {
    return apiError("VALIDATION_ERROR", "Invalid request.", 400);
  }
  const parsed = companyAdminMfaResetSchema.safeParse(input);
  if (!parsed.success) {
    return apiError(
      "VALIDATION_ERROR",
      "Enter the owner email, verification reference, reason, and confirm the identity check.",
      400,
    );
  }

  const session = await requireSession();
  if (!session.authenticated)
    return apiError("UNAUTHENTICATED", "Authentication is required.", 401);
  try {
    const result = await runCompanyAdminMfaReset(
      { id: session.user.id, platformRole: session.user.platformRole },
      parsed.data,
      undefined,
      { correlationId: randomUUID() },
    );
    return apiSuccess(result);
  } catch (error) {
    if (error instanceof MfaResetError) {
      if (error.reason === "unauthenticated")
        return apiError("UNAUTHENTICATED", "Authentication is required.", 401);
      if (error.reason === "forbidden")
        return apiError(
          "FORBIDDEN",
          "Only a Super Admin can reset a Company Admin authenticator.",
          403,
        );
      if (error.reason === "verification_required")
        return apiError(
          "VALIDATION_ERROR",
          "Verify the request through the recorded owner contact and enter the reference and reason.",
          400,
        );
      if (error.reason === "target_unavailable")
        return apiError(
          "NOT_FOUND",
          "No resettable owner Company Admin MFA account was found.",
          404,
        );
      if (error.reason === "reset_conflict")
        return apiError(
          "CONFLICT",
          "The account changed before the reset completed. Refresh and try again.",
          409,
        );
    }
    return apiError("SERVICE_UNAVAILABLE", "The MFA reset could not be completed.", 503);
  }
}
