import "server-only";

import { apiError } from "@/backend/utils/api-response";

export function portalWorkerError(
  reason:
    "unauthenticated" | "not_found" | "duplicate" | "too_many" | "in_use" | "invalid_industry",
) {
  if (reason === "unauthenticated")
    return apiError("UNAUTHENTICATED", "Authentication is required.", 401);
  if (reason === "not_found") return apiError("NOT_FOUND", "This worker was not found.", 404);
  if (reason === "invalid_industry")
    return apiError("VALIDATION_ERROR", "Choose an industry from the list.", 400);
  const message = {
    duplicate: "A worker with this name already exists.",
    too_many: "You have reached the maximum number of workers.",
    in_use: "The company already has records for this worker, so sharing cannot be stopped.",
  }[reason];
  return apiError("CONFLICT", message, 409);
}
