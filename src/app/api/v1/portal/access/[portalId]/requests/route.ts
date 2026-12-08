import { createPortalDocumentRequest } from "@/backend/modules/portal/workers-service";
import { documentRequestInputSchema } from "@/backend/modules/requests/validation";
import { apiError, apiSuccess } from "@/backend/utils/api-response";

export const runtime = "nodejs";

export async function POST(
  request: Request,
  { params }: { params: Promise<{ portalId: string }> },
) {
  const parsed = documentRequestInputSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success)
    return apiError("VALIDATION_ERROR", "Choose at least one document to request.", 400);
  try {
    const result = await createPortalDocumentRequest((await params).portalId, parsed.data);
    if (!result.allowed) {
      if (result.reason === "unauthenticated")
        return apiError("UNAUTHENTICATED", "Authentication is required.", 401);
      if (result.reason === "requirement_not_found")
        return apiError("VALIDATION_ERROR", "Choose documents from the checklist.", 400);
      return apiError("NOT_FOUND", "Share the worker with the company first.", 404);
    }
    return apiSuccess(
      { request: result.record, uploadUrl: result.uploadUrl, emailSent: result.emailSent },
      201,
    );
  } catch {
    return apiError("SERVICE_UNAVAILABLE", "The request could not be created.", 503);
  }
}
