import { z } from "zod";
import { openBillingPortal } from "@/backend/modules/billing/service";
import { tenantAccessErrorResponse } from "@/backend/security/tenant-access";
import { apiError, apiSuccess } from "@/backend/utils/api-response";

const paramsSchema = z.object({ organizationId: z.string().regex(/^[a-f\d]{24}$/i) });

export async function POST(
  _request: Request,
  { params }: { params: Promise<{ organizationId: string }> },
) {
  const parsedParams = paramsSchema.safeParse(await params);
  if (!parsedParams.success) return apiError("NOT_FOUND", "Workspace not found.", 404);
  try {
    const result = await openBillingPortal(parsedParams.data.organizationId);
    if (!result.allowed) {
      if (result.reason === "no_subscription")
        return apiError("NOT_FOUND", "There is no subscription to manage yet.", 404);
      if (result.reason === "not_configured")
        return apiError("SERVICE_UNAVAILABLE", "The billing portal is not available yet.", 503);
      return tenantAccessErrorResponse(result)!;
    }
    return apiSuccess({ url: result.url });
  } catch {
    return apiError("SERVICE_UNAVAILABLE", "The billing portal could not be opened.", 503);
  }
}
