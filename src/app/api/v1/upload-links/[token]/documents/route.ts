import { beginEvidenceUpload } from "@/backend/modules/documents/service";
import { beginUploadInputSchema } from "@/backend/modules/documents/validation";
import { uploadLinkTokenSchema } from "@/backend/modules/requests/validation";
import { apiError, apiSuccess } from "@/backend/utils/api-response";
import { beginUploadError } from "@/backend/modules/documents/upload-errors";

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
      return beginUploadError(result.reason);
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
