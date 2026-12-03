import { z } from "zod";
import {
  archiveSubcontractor,
  updateSubcontractor,
} from "@/backend/modules/subcontractors/service";
import { tenantAccessErrorResponse } from "@/backend/security/tenant-access";
import { apiError, apiSuccess } from "@/backend/utils/api-response";
import { subcontractorUpdateSchema } from "@/backend/modules/records/validation";

const paramsSchema = z.object({
  organizationId: z.string().regex(/^[a-f\d]{24}$/i),
  subcontractorId: z.string().regex(/^[a-f\d]{24}$/i),
});

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ organizationId: string; subcontractorId: string }> },
) {
  const parsedParams = paramsSchema.safeParse(await params);
  if (!parsedParams.success) return apiError("NOT_FOUND", "Subcontractor not found.", 404);
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return apiError("VALIDATION_ERROR", "Invalid request body.", 400);
  }
  const parsed = subcontractorUpdateSchema.safeParse(body);
  if (!parsed.success || Object.keys(parsed.data ?? {}).length === 0)
    return apiError("VALIDATION_ERROR", "Enter valid subcontractor details.", 400);
  try {
    const result = await updateSubcontractor(
      parsedParams.data.organizationId,
      parsedParams.data.subcontractorId,
      parsed.data,
    );
    if (!result.allowed) {
      if (result.reason === "invalid_industry")
        return apiError("VALIDATION_ERROR", "Choose an industry configured for this workspace.", 400);
      if (result.reason === "duplicate")
        return apiError("CONFLICT", "A subcontractor with this company name already exists.", 409);
      if (result.reason === "not_found")
        return apiError("NOT_FOUND", "Subcontractor not found.", 404);
      return tenantAccessErrorResponse(result)!;
    }
    return apiSuccess({ subcontractor: result.record });
  } catch {
    return apiError("SERVICE_UNAVAILABLE", "Subcontractor could not be updated.", 503);
  }
}

export async function DELETE(
  _request: Request,
  { params }: { params: Promise<{ organizationId: string; subcontractorId: string }> },
) {
  const parsed = paramsSchema.safeParse(await params);
  if (!parsed.success) return apiError("NOT_FOUND", "Subcontractor not found.", 404);
  try {
    const result = await archiveSubcontractor(
      parsed.data.organizationId,
      parsed.data.subcontractorId,
    );
    if (!result.allowed) {
      if (result.reason === "not_found")
        return apiError("NOT_FOUND", "Subcontractor not found.", 404);
      return tenantAccessErrorResponse(result)!;
    }
    return apiSuccess({ archived: true });
  } catch {
    return apiError("SERVICE_UNAVAILABLE", "Subcontractor could not be archived.", 503);
  }
}
