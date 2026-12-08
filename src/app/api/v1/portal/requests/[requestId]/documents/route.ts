import { beginEvidenceUpload } from "@/backend/modules/documents/service";
import { beginUploadError } from "@/backend/modules/documents/upload-errors";
import { beginUploadInputSchema } from "@/backend/modules/documents/validation";
import { resolvePortalUpload } from "@/backend/modules/portal/requests-service";
import { apiError, apiSuccess } from "@/backend/utils/api-response";

export const runtime = "nodejs";

export async function POST(
  request: Request,
  { params }: { params: Promise<{ requestId: string }> },
) {
  const parsed = beginUploadInputSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success)
    return apiError("VALIDATION_ERROR", "Choose a PDF, JPG or PNG file up to 10 MB.", 400);
  try {
    const portal = await resolvePortalUpload((await params).requestId);
    if (!portal.allowed)
      return portal.reason === "unauthenticated"
        ? apiError("UNAUTHENTICATED", "Authentication is required.", 401)
        : apiError("NOT_FOUND", "This request was not found.", 404);
    const result = await beginEvidenceUpload(portal.source, parsed.data);
    if (!result.allowed) return beginUploadError(result.reason);
    return apiSuccess(
      {
        documentId: result.documentId,
        uploadUrl: result.uploadUrl,
        expiresInSeconds: result.expiresInSeconds,
      },
      201,
    );
  } catch {
    return apiError("SERVICE_UNAVAILABLE", "The upload could not be started.", 503);
  }
}
