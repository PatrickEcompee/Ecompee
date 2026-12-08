import { reviewDecisionInputSchema } from "@/backend/modules/documents/validation";
import { reviewPortalDocument } from "@/backend/modules/portal/documents-service";
import { apiError, apiSuccess } from "@/backend/utils/api-response";

export const runtime = "nodejs";

export async function POST(
  request: Request,
  { params }: { params: Promise<{ portalId: string; documentId: string }> },
) {
  const parsed = reviewDecisionInputSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success)
    return apiError(
      "VALIDATION_ERROR",
      "Accepting needs an expiry date from today onwards, or No expiry, and an issue date no later than today. Rejecting needs a reason.",
      400,
    );
  try {
    const { portalId, documentId } = await params;
    const result = await reviewPortalDocument(portalId, documentId, parsed.data);
    if (!result.allowed) {
      if (result.reason === "unauthenticated")
        return apiError("UNAUTHENTICATED", "Authentication is required.", 401);
      if (result.reason === "already_decided")
        return apiError(
          "CONFLICT",
          "This document is already reviewed. Please refresh the page.",
          409,
        );
      return apiError("NOT_FOUND", "Document not found.", 404);
    }
    return apiSuccess({ status: result.status });
  } catch {
    return apiError("SERVICE_UNAVAILABLE", "The decision could not be recorded.", 503);
  }
}
