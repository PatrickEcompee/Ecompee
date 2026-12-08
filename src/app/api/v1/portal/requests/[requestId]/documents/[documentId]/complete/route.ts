import { completeEvidenceUpload } from "@/backend/modules/documents/service";
import { completeUploadError } from "@/backend/modules/documents/upload-errors";
import { resolvePortalUpload } from "@/backend/modules/portal/requests-service";
import { apiError, apiSuccess } from "@/backend/utils/api-response";

export const runtime = "nodejs";

export async function POST(
  _request: Request,
  { params }: { params: Promise<{ requestId: string; documentId: string }> },
) {
  const { requestId, documentId } = await params;
  if (!/^[a-f\d]{24}$/i.test(documentId))
    return apiError("NOT_FOUND", "This upload could not be found.", 404);
  try {
    const portal = await resolvePortalUpload(requestId);
    if (!portal.allowed)
      return portal.reason === "unauthenticated"
        ? apiError("UNAUTHENTICATED", "Authentication is required.", 401)
        : apiError("NOT_FOUND", "This request was not found.", 404);
    const result = await completeEvidenceUpload(portal.source, documentId);
    if (!result.allowed) return completeUploadError(result.reason);
    return apiSuccess({ document: result.document });
  } catch {
    return apiError("SERVICE_UNAVAILABLE", "The upload could not be confirmed.", 503);
  }
}
