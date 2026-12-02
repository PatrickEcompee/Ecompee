import { z } from "zod";
import { updateRequirementTemplate } from "@/backend/modules/compliance/service";
import { requirementTemplateUpdateSchema } from "@/backend/modules/records/validation";
import { tenantAccessErrorResponse } from "@/backend/security/tenant-access";
import { apiError, apiSuccess } from "@/backend/utils/api-response";

const paramsSchema = z.object({
  organizationId: z.string().regex(/^[a-f\d]{24}$/i),
  templateId: z.string().regex(/^[a-f\d]{24}$/i),
});

export async function PUT(
  request: Request,
  { params }: { params: Promise<{ organizationId: string; templateId: string }> },
) {
  const parsedParams = paramsSchema.safeParse(await params);
  if (!parsedParams.success) return apiError("NOT_FOUND", "Requirement template not found.", 404);
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return apiError("VALIDATION_ERROR", "Invalid request body.", 400);
  }
  const parsed = requirementTemplateUpdateSchema.safeParse(body);
  if (!parsed.success)
    return apiError(
      "VALIDATION_ERROR",
      "Review the requirement names, categories and expiry settings.",
      400,
    );
  try {
    const result = await updateRequirementTemplate(
      parsedParams.data.organizationId,
      parsedParams.data.templateId,
      parsed.data,
    );
    if (!result.allowed) {
      if (result.reason === "not_found")
        return apiError("NOT_FOUND", "Requirement template not found.", 404);
      return tenantAccessErrorResponse(result)!;
    }
    return apiSuccess({ template: result.template });
  } catch {
    return apiError("SERVICE_UNAVAILABLE", "Requirement template could not be saved.", 503);
  }
}
