import { z } from "zod";
import { startCheckout } from "@/backend/modules/billing/service";
import { tenantAccessErrorResponse } from "@/backend/security/tenant-access";
import { apiError, apiSuccess } from "@/backend/utils/api-response";
import { checkoutInputSchema } from "@/shared/validations/billing";

const paramsSchema = z.object({ organizationId: z.string().regex(/^[a-f\d]{24}$/i) });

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
  const parsed = checkoutInputSchema.safeParse(body);
  if (!parsed.success)
    return apiError("VALIDATION_ERROR", "Choose a plan and billing period.", 400);
  try {
    const result = await startCheckout(parsedParams.data.organizationId, parsed.data);
    if (!result.allowed) {
      if (result.reason === "already_subscribed")
        return apiError("CONFLICT", "This workspace already has a subscription.", 409);
      if (result.reason === "not_configured")
        return apiError("SERVICE_UNAVAILABLE", "Checkout is not available yet.", 503);
      return tenantAccessErrorResponse(result)!;
    }
    return apiSuccess({ url: result.url });
  } catch {
    return apiError("SERVICE_UNAVAILABLE", "Checkout could not be started. Please try again.", 503);
  }
}
