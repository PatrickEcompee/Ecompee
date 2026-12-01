import "server-only";

import Stripe from "stripe";
import { getServerEnv } from "@/config/env";

let stripeClient: Stripe | undefined;

export function getStripeClient(): Stripe {
  const { STRIPE_SECRET_KEY } = getServerEnv();
  if (!STRIPE_SECRET_KEY) throw new Error("Stripe is not configured.");
  stripeClient ??= new Stripe(STRIPE_SECRET_KEY);
  return stripeClient;
}

export function verifyStripeWebhook(rawBody: string | Buffer, signature: string): Stripe.Event {
  const { STRIPE_WEBHOOK_SECRET } = getServerEnv();
  if (!STRIPE_WEBHOOK_SECRET) throw new Error("Stripe webhook verification is not configured.");
  return getStripeClient().webhooks.constructEvent(rawBody, signature, STRIPE_WEBHOOK_SECRET);
}
