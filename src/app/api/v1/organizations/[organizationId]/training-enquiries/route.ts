import { z } from "zod";
import { submitTrainingEnquiry } from "@/backend/modules/training/service";
import { tenantAccessErrorResponse } from "@/backend/security/tenant-access";
import { apiError, apiSuccess } from "@/backend/utils/api-response";
import { trainingEnquiryInputSchema } from "@/shared/validations/training";

const paramsSchema = z.object({ organizationId: z.string().regex(/^[a-f\d]{24}$/i) });

export async function POST(
  request: Request,
  { params }: { params: Promise<{ organizationId: string }> },
) {
  const parsedParams = paramsSchema.safeParse(await params);
  if (!parsedParams.success) return apiError("NOT_FOUND", "Workspace not found.", 404);
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return apiError("VALIDATION_ERROR", "Invalid request body.", 400);
  }
  const parsed = trainingEnquiryInputSchema.safeParse(body);
  if (!parsed.success)
    return apiError(
      "VALIDATION_ERROR",
      parsed.error.issues[0]?.message ?? "Check the enquiry details.",
      400,
    );
  try {
    const result = await submitTrainingEnquiry(parsedParams.data.organizationId, parsed.data);
    if (!result.allowed) {
      if (result.reason === "consent_required")
        return apiError("VALIDATION_ERROR", "Tick the consent box to send this enquiry.", 400);
      if (result.reason === "not_found")
        return apiError("NOT_FOUND", "Subcontractor or worker not found.", 404);
      if (result.reason === "not_configured" || result.reason === "email_failed")
        return apiError(
          "SERVICE_UNAVAILABLE",
          "The enquiry could not be sent to All Action Safety. Please try again later.",
          503,
        );
      return tenantAccessErrorResponse(result)!;
    }
    return apiSuccess({ enquiry: result.enquiry }, 201);
  } catch {
    return apiError("SERVICE_UNAVAILABLE", "The enquiry could not be sent. Please try again.", 503);
  }
}
