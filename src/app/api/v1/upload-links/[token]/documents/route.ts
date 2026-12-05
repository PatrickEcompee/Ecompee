import { beginEvidenceUpload } from "@/backend/modules/documents/service";
import { beginUploadInputSchema } from "@/backend/modules/documents/validation";
import { uploadLinkTokenSchema } from "@/backend/modules/requests/validation";
import { apiError, apiSuccess } from "@/backend/utils/api-response";

export async function POST(request: Request, { params }: { params: Promise<{ token: string }> }) {
  const token = uploadLinkTokenSchema.safeParse((await params).token);
  if (!token.success) return apiError("NOT_FOUND", "This upload link is not valid.", 404);
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return apiError("VALIDATION_ERROR", "Invalid request body.", 400);
  }
  const parsed = beginUploadInputSchema.safeParse(body);
  if (!parsed.success)
    return apiError("VALIDATION_ERROR", "Choose a PDF, JPG or PNG file up to 10 MB.", 400);
  try {
    const result = await beginEvidenceUpload(token.data, parsed.data);
    if (!result.allowed) {
      switch (result.reason) {
        case "invalid":
        case "revoked":
        case "expired":
          return apiError("NOT_FOUND", "This upload link is no longer valid.", 404);
        case "requirement_not_requested":
          return apiError("VALIDATION_ERROR", "This document is not part of the request.", 400);
        case "upload_limit":
          return apiError("RATE_LIMITED", "This request has reached its upload limit.", 429);
        default:
          return apiError("VALIDATION_ERROR", "Choose a PDF, JPG or PNG file up to 10 MB.", 400);
      }
    }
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
