import {
  archiveIndustry,
  renameIndustry,
} from "@/backend/modules/compliance/service";
import {
  industryArchiveSchema,
  industryRenameSchema,
} from "@/backend/modules/records/validation";
import { tenantAccessErrorResponse } from "@/backend/security/tenant-access";
import { apiError, apiSuccess } from "@/backend/utils/api-response";

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ organizationId: string; industryId: string }> },
) {
  const { organizationId, industryId } = await params;
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return apiError("VALIDATION_ERROR", "Invalid request body.", 400);
  }

  const renameInput = industryRenameSchema.safeParse(body);
  const archiveInput = industryArchiveSchema.safeParse(body);
  if (!renameInput.success && !archiveInput.success)
    return apiError("VALIDATION_ERROR", "Provide a new industry name or archive status.", 400);

  try {
    const result = renameInput.success
      ? await renameIndustry(organizationId, industryId, renameInput.data)
      : archiveInput.success
        ? await archiveIndustry(organizationId, industryId, archiveInput.data.archived)
        : null;
    if (!result) return apiError("VALIDATION_ERROR", "Provide a valid industry update.", 400);
    if (!result.allowed) {
      if (result.reason === "duplicate") return apiError("CONFLICT", "This industry name already exists.", 409);
      if (result.reason === "not_found") return apiError("NOT_FOUND", "Industry not found.", 404);
      return tenantAccessErrorResponse(result)!;
    }
    return apiSuccess({ industry: result.industry });
  } catch {
    return apiError("SERVICE_UNAVAILABLE", "Industry could not be updated.", 503);
  }
}
