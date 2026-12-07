import { handleStripeWebhook } from "@/backend/modules/billing/service";
import { apiError, apiSuccess } from "@/backend/utils/api-response";

export async function POST(request: Request) {
  const rawBody = await request.text();
  try {
    const result = await handleStripeWebhook(rawBody, request.headers.get("stripe-signature"));
    if (result.status === "invalid")
      return apiError("VALIDATION_ERROR", "The webhook signature is not valid.", 400);
    if (result.status === "not_configured")
      return apiError("SERVICE_UNAVAILABLE", "Webhooks are not configured.", 503);
    return apiSuccess({ received: true });
  } catch {
    return apiError("INTERNAL_ERROR", "The webhook could not be processed.", 500);
  }
}
