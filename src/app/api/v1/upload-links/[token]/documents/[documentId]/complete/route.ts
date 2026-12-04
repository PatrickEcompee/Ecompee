import { completeEvidenceUpload } from "@/backend/modules/documents/service";
import { uploadLinkTokenSchema } from "@/backend/modules/requests/validation";
import { apiError, apiSuccess } from "@/backend/utils/api-response";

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
      switch (result.reason) {
        case "invalid":
        case "revoked":
        case "expired":
          return apiError("NOT_FOUND", "This upload link is no longer valid.", 404);
        case "upload_missing":
          return apiError("VALIDATION_ERROR", "The file did not finish uploading. Try again.", 400);
        case "invalid_file":
          return apiError(
            "VALIDATION_ERROR",
            "The file does not match a supported PDF, JPG or PNG. Upload it again.",
            400,
          );
        default:
          return apiError("NOT_FOUND", "This upload could not be found.", 404);
      }
    }
    return apiSuccess({ document: result.document });
  } catch {
    return apiError("SERVICE_UNAVAILABLE", "The upload could not be confirmed.", 503);
  }
}
