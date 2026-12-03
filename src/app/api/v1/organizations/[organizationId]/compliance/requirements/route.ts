import {
  createRequirementTemplate,
  listRequirementTemplates,
} from "@/backend/modules/compliance/service";
import { newIndustrySchema } from "@/backend/modules/records/validation";
import { tenantAccessErrorResponse } from "@/backend/security/tenant-access";
import { apiError, apiSuccess } from "@/backend/utils/api-response";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ organizationId: string }> },
) {
  const { organizationId } = await params;
  try {
    const result = await listRequirementTemplates(organizationId);
    if (!result.allowed) return tenantAccessErrorResponse(result)!;
    return apiSuccess({ templates: result.templates });
  } catch {
    return apiError("SERVICE_UNAVAILABLE", "Requirement templates could not be loaded.", 503);
  }
}

export async function POST(
  request: Request,
  { params }: { params: Promise<{ organizationId: string }> },
) {
  const { organizationId } = await params;
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return apiError("VALIDATION_ERROR", "Invalid request body.", 400);
  }
  const parsed = newIndustrySchema.safeParse(body);
  if (!parsed.success) return apiError("VALIDATION_ERROR", "Choose a supported industry.", 400);
  try {
    const result = await createRequirementTemplate(organizationId, parsed.data);
    if (!result.allowed) {
      if (result.reason === "invalid_industry")
        return apiError("VALIDATION_ERROR", "Choose an industry configured for this workspace.", 400);
      if (result.reason === "duplicate")
        return apiError("CONFLICT", "A checklist already exists for this industry.", 409);
      return tenantAccessErrorResponse(result)!;
    }
    return apiSuccess({ template: result.template }, 201);
  } catch {
    return apiError("SERVICE_UNAVAILABLE", "Requirement template could not be created.", 503);
  }
}
