import "server-only";

import { apiError } from "@/backend/utils/api-response";

export function beginUploadError(reason: string) {
  switch (reason) {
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

export function completeUploadError(reason: string) {
  switch (reason) {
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
