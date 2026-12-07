import { getPlanPricing, updatePlanPricing } from "@/backend/modules/billing/pricing-service";
import { platformAccessErrorResponse } from "@/backend/security/platform-access";
import { apiError, apiSuccess } from "@/backend/utils/api-response";
import { planPricingInputSchema } from "@/shared/validations/billing";

export const runtime = "nodejs";

export async function GET() {
  try {
    const result = await getPlanPricing();
    if (!result.allowed) return platformAccessErrorResponse(result);
    return apiSuccess(result.pricing);
  } catch {
    return apiError("SERVICE_UNAVAILABLE", "Plan prices could not be loaded.", 503);
  }
}

export async function PUT(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return apiError("VALIDATION_ERROR", "Invalid request body.", 400);
  }
  const parsed = planPricingInputSchema.safeParse(body);
  if (!parsed.success)
    return apiError(
      "VALIDATION_ERROR",
      parsed.error.issues[0]?.message ?? "Check the plan prices.",
      400,
    );
  try {
    const result = await updatePlanPricing(parsed.data);
    if (!result.allowed) {
      if (result.reason === "not_configured")
        return apiError("SERVICE_UNAVAILABLE", "Stripe is not configured yet.", 503);
      return platformAccessErrorResponse(result);
    }
    return apiSuccess({ ...result.pricing, portalSynced: result.portalSynced });
  } catch {
    return apiError(
      "SERVICE_UNAVAILABLE",
      "Plan prices could not all be saved. Check them and try again.",
      503,
    );
  }
}
