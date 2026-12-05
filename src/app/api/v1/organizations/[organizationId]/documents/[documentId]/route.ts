import { z } from "zod";
import {
  getEvidenceDocument,
  updateEvidenceDocumentMetadata,
} from "@/backend/modules/documents/service";
import { documentMetadataInputSchema } from "@/backend/modules/documents/validation";
import { tenantAccessErrorResponse } from "@/backend/security/tenant-access";
import { apiError, apiSuccess } from "@/backend/utils/api-response";

const paramsSchema = z.object({
  organizationId: z.string().regex(/^[a-f\d]{24}$/i),
  documentId: z.string().regex(/^[a-f\d]{24}$/i),
});

type Context = { params: Promise<{ organizationId: string; documentId: string }> };

export async function GET(_request: Request, { params }: Context) {
  const parsedParams = paramsSchema.safeParse(await params);
  if (!parsedParams.success) return apiError("NOT_FOUND", "Document not found.", 404);
  try {
    const result = await getEvidenceDocument(
      parsedParams.data.organizationId,
      parsedParams.data.documentId,
    );
    if (!result.allowed) {
      if (result.reason === "not_found") return apiError("NOT_FOUND", "Document not found.", 404);
      return tenantAccessErrorResponse(result)!;
    }
    return apiSuccess({
      document: result.document,
      history: result.history,
      canReview: result.canReview,
    });
  } catch {
    return apiError("SERVICE_UNAVAILABLE", "The document could not be loaded.", 503);
  }
}

export async function PATCH(request: Request, { params }: Context) {
  const parsedParams = paramsSchema.safeParse(await params);
  if (!parsedParams.success) return apiError("NOT_FOUND", "Document not found.", 404);
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return apiError("VALIDATION_ERROR", "Invalid request body.", 400);
  }
  const parsed = documentMetadataInputSchema.safeParse(body);
  if (!parsed.success)
    return apiError("VALIDATION_ERROR", "Check the document dates and details.", 400);
  try {
    const result = await updateEvidenceDocumentMetadata(
      parsedParams.data.organizationId,
      parsedParams.data.documentId,
      parsed.data,
    );
    if (!result.allowed) {
      if (result.reason === "not_found") return apiError("NOT_FOUND", "Document not found.", 404);
      if (result.reason === "expiry_in_past")
        return apiError("VALIDATION_ERROR", "The expiry date can’t be in the past.", 400);
      if (result.reason === "expiry_required")
        return apiError(
          "VALIDATION_ERROR",
          "An accepted document needs an expiry date or No expiry.",
          400,
        );
      return tenantAccessErrorResponse(result)!;
    }
    return apiSuccess({ updated: true });
  } catch {
    return apiError("SERVICE_UNAVAILABLE", "The document could not be updated.", 503);
  }
}
