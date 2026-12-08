import { completeEvidenceUpload } from "@/backend/modules/documents/service";
import { uploadLinkTokenSchema } from "@/backend/modules/requests/validation";
import { apiError, apiSuccess } from "@/backend/utils/api-response";
import { completeUploadError } from "@/backend/modules/documents/upload-errors";

export async function POST(
  _request: Request,
  { params }: { params: Promise<{ token: string; documentId: string }> },
) {
  const { token, documentId } = await params;
  const parsedToken = uploadLinkTokenSchema.safeParse(token);
  if (!parsedToken.success || !/^[a-f\d]{24}$/i.test(documentId))
    return apiError("NOT_FOUND", "This upload could not be found.", 404);
  try {
    const result = await completeEvidenceUpload(parsedToken.data, documentId);
    if (!result.allowed) {
      return completeUploadError(result.reason);
    }
    return apiSuccess({ document: result.document });
  } catch {
    return apiError("SERVICE_UNAVAILABLE", "The upload could not be confirmed.", 503);
  }
}
