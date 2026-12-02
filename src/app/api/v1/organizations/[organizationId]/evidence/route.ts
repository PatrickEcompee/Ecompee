import { createEvidenceMetadata, listEvidenceMetadata } from "@/backend/modules/evidence/service";
import { evidenceMetadataInputSchema } from "@/backend/modules/records/validation";
import { tenantAccessErrorResponse } from "@/backend/security/tenant-access";
import { apiError, apiSuccess } from "@/backend/utils/api-response";

export async function GET(
  request: Request,
  { params }: { params: Promise<{ organizationId: string }> },
) {
  const { organizationId } = await params;
  const search = new URL(request.url).searchParams;
  const ownerType = search.get("ownerType");
  const ownerId = search.get("ownerId");
  if ((ownerType !== "company" && ownerType !== "worker") || !ownerId)
    return apiError("VALIDATION_ERROR", "Select a valid evidence owner.", 400);
  try {
    const result = await listEvidenceMetadata(organizationId, ownerType, ownerId);
    if (!result.allowed) {
      if (result.reason === "not_found")
        return apiError("NOT_FOUND", "Evidence owner was not found.", 404);
      return tenantAccessErrorResponse(result)!;
    }
    return apiSuccess({ records: result.records });
  } catch {
    return apiError("SERVICE_UNAVAILABLE", "Evidence metadata could not be loaded.", 503);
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
  const parsed = evidenceMetadataInputSchema.safeParse(body);
  if (!parsed.success)
    return apiError("VALIDATION_ERROR", "Enter valid evidence details and dates.", 400);
  try {
    const result = await createEvidenceMetadata(organizationId, parsed.data);
    if (!result.allowed) {
      if (result.reason === "requirement_not_found")
        return apiError("VALIDATION_ERROR", "Select a requirement assigned to this record.", 400);
      if (result.reason === "expiry_not_applicable")
        return apiError("VALIDATION_ERROR", "This requirement is marked as having no expiry.", 400);
      if (result.reason === "not_found")
        return apiError("NOT_FOUND", "Evidence owner was not found.", 404);
      if (result.reason === "invalid_owner")
        return apiError("VALIDATION_ERROR", "Select a valid worker for this evidence.", 400);
      return tenantAccessErrorResponse(result)!;
    }
    return apiSuccess({ record: result.record }, 201);
  } catch {
    return apiError("SERVICE_UNAVAILABLE", "Evidence metadata could not be saved.", 503);
  }
}
