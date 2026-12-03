import {
  createIndustry,
  listIndustries,
} from "@/backend/modules/compliance/service";
import { customIndustryInputSchema } from "@/backend/modules/records/validation";
import { tenantAccessErrorResponse } from "@/backend/security/tenant-access";
import { apiError, apiSuccess } from "@/backend/utils/api-response";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ organizationId: string }> },
) {
  const { organizationId } = await params;
  try {
    const result = await listIndustries(organizationId);
    if (!result.allowed) return tenantAccessErrorResponse(result)!;
    return apiSuccess({ industries: result.industries });
  } catch {
    return apiError("SERVICE_UNAVAILABLE", "Industries could not be loaded.", 503);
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
  const parsed = customIndustryInputSchema.safeParse(body);
  if (!parsed.success) return apiError("VALIDATION_ERROR", "Enter an industry name (2–80 characters).", 400);
  try {
    const result = await createIndustry(organizationId, parsed.data.name);
    if (!result.allowed) {
      if (result.reason === "duplicate") return apiError("CONFLICT", "This industry already exists.", 409);
      return tenantAccessErrorResponse(result)!;
    }
    return apiSuccess({ industry: result.industry }, 201);
  } catch {
    return apiError("SERVICE_UNAVAILABLE", "Industry could not be added.", 503);
  }
}
