import { z } from "zod";
import { createDocumentRequest, listDocumentRequests } from "@/backend/modules/requests/service";
import { documentRequestInputSchema } from "@/backend/modules/requests/validation";
import { tenantAccessErrorResponse } from "@/backend/security/tenant-access";
import { apiError, apiSuccess } from "@/backend/utils/api-response";

const paramsSchema = z.object({ organizationId: z.string().regex(/^[a-f\d]{24}$/i) });

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ organizationId: string }> },
) {
  const parsedParams = paramsSchema.safeParse(await params);
  if (!parsedParams.success) return apiError("NOT_FOUND", "Workspace not found.", 404);
  try {
    const result = await listDocumentRequests(parsedParams.data.organizationId);
    if (!result.allowed) return tenantAccessErrorResponse(result)!;
    return apiSuccess({ requests: result.records });
  } catch {
    return apiError("SERVICE_UNAVAILABLE", "Requests could not be loaded.", 503);
  }
}

export async function POST(
  request: Request,
  { params }: { params: Promise<{ organizationId: string }> },
) {
  const parsedParams = paramsSchema.safeParse(await params);
  if (!parsedParams.success) return apiError("NOT_FOUND", "Workspace not found.", 404);
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return apiError("VALIDATION_ERROR", "Invalid request body.", 400);
  }
  const parsed = documentRequestInputSchema.safeParse(body);
  if (!parsed.success)
    return apiError(
      "VALIDATION_ERROR",
      "Choose a subcontractor or worker and at least one document to request.",
      400,
    );
  try {
    const result = await createDocumentRequest(parsedParams.data.organizationId, parsed.data);
    if (!result.allowed) {
      if (result.reason === "not_found")
        return apiError("NOT_FOUND", "Subcontractor or worker not found.", 404);
      if (result.reason === "requirement_not_found")
        return apiError(
          "VALIDATION_ERROR",
          "Choose documents from this workspace's checklist for the selected record.",
          400,
        );
      return tenantAccessErrorResponse(result)!;
    }
    return apiSuccess(
      { request: result.record, uploadUrl: result.uploadUrl, emailSent: result.emailSent },
      201,
    );
  } catch {
    return apiError("SERVICE_UNAVAILABLE", "The request could not be created.", 503);
  }
}
