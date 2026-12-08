import { z } from "zod";
import { reviewEvidenceDocument } from "@/backend/modules/documents/service";
import { reviewDecisionInputSchema } from "@/backend/modules/documents/validation";
import { tenantAccessErrorResponse } from "@/backend/security/tenant-access";
import { apiError, apiSuccess } from "@/backend/utils/api-response";

const paramsSchema = z.object({
  organizationId: z.string().regex(/^[a-f\d]{24}$/i),
  documentId: z.string().regex(/^[a-f\d]{24}$/i),
});

export async function POST(
  request: Request,
  { params }: { params: Promise<{ organizationId: string; documentId: string }> },
) {
  const parsedParams = paramsSchema.safeParse(await params);
  if (!parsedParams.success) return apiError("NOT_FOUND", "Document not found.", 404);
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return apiError("VALIDATION_ERROR", "Invalid request body.", 400);
  }
  const parsed = reviewDecisionInputSchema.safeParse(body);
  if (!parsed.success)
    return apiError(
      "VALIDATION_ERROR",
      "Accepting needs an expiry date from today onwards, or No expiry, and an issue date no later than today. Rejecting needs a reason.",
      400,
    );
  try {
    const result = await reviewEvidenceDocument(
      parsedParams.data.organizationId,
      parsedParams.data.documentId,
      parsed.data,
    );
    if (!result.allowed) {
      if (result.reason === "not_found") return apiError("NOT_FOUND", "Document not found.", 404);
      if (result.reason === "already_decided")
        return apiError(
          "CONFLICT",
          "This document is already reviewed. Please refresh the page.",
          409,
        );
      return tenantAccessErrorResponse(result)!;
    }
    return apiSuccess({ status: result.status });
  } catch {
    return apiError("SERVICE_UNAVAILABLE", "The decision could not be recorded.", 503);
  }
}
