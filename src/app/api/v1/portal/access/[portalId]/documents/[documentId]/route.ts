import { getPortalDocument } from "@/backend/modules/portal/documents-service";
import { apiError, apiSuccess } from "@/backend/utils/api-response";

export const runtime = "nodejs";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ portalId: string; documentId: string }> },
) {
  try {
    const { portalId, documentId } = await params;
    const result = await getPortalDocument(portalId, documentId);
    if (!result.allowed)
      return result.reason === "unauthenticated"
        ? apiError("UNAUTHENTICATED", "Authentication is required.", 401)
        : apiError("NOT_FOUND", "Document not found.", 404);
    return apiSuccess({
      document: result.document,
      history: result.history,
      canReview: result.canReview,
    });
  } catch {
    return apiError("SERVICE_UNAVAILABLE", "The document could not be loaded.", 503);
  }
}
