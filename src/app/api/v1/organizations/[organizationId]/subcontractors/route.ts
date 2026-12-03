import { z } from "zod";
import { createSubcontractor, listSubcontractors } from "@/backend/modules/subcontractors/service";
import { tenantAccessErrorResponse } from "@/backend/security/tenant-access";
import { apiError, apiSuccess } from "@/backend/utils/api-response";
import { subcontractorInputSchema } from "@/backend/modules/records/validation";

const querySchema = z.object({
  search: z.string().trim().max(100).optional().default(""),
  status: z.enum(["active", "archived"]).optional().default("active"),
});

export async function GET(
  request: Request,
  { params }: { params: Promise<{ organizationId: string }> },
) {
  const { organizationId } = await params;
  const url = new URL(request.url);
  const query = querySchema.safeParse({
    search: url.searchParams.get("search") ?? "",
    status: url.searchParams.get("status") ?? "active",
  });
  if (!query.success) return apiError("VALIDATION_ERROR", "Choose valid search filters.", 400);
  try {
    const result = await listSubcontractors(organizationId, query.data.search, query.data.status);
    if (!result.allowed) return tenantAccessErrorResponse(result)!;
    return apiSuccess({ subcontractors: result.records });
  } catch {
    return apiError("SERVICE_UNAVAILABLE", "Subcontractors could not be loaded.", 503);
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
  const parsed = subcontractorInputSchema.safeParse(body);
  if (!parsed.success)
    return apiError("VALIDATION_ERROR", "Enter valid subcontractor details.", 400);
  try {
    const result = await createSubcontractor(organizationId, parsed.data);
    if (!result.allowed) {
      if (result.reason === "invalid_industry")
        return apiError("VALIDATION_ERROR", "Choose an industry configured for this workspace.", 400);
      if (result.reason === "duplicate")
        return apiError("CONFLICT", "A subcontractor with this company name already exists.", 409);
      return tenantAccessErrorResponse(result)!;
    }
    return apiSuccess({ subcontractor: result.record }, 201);
  } catch {
    return apiError("SERVICE_UNAVAILABLE", "Subcontractor could not be created.", 503);
  }
}
