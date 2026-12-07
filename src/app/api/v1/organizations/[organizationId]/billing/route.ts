import { z } from "zod";
import { getBillingOverview } from "@/backend/modules/billing/service";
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
    const result = await getBillingOverview(parsedParams.data.organizationId);
    if (!result.allowed) return tenantAccessErrorResponse(result)!;
    return apiSuccess(result.overview);
  } catch {
    return apiError("SERVICE_UNAVAILABLE", "Billing is temporarily unavailable.", 503);
  }
}
