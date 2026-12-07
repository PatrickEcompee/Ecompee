import "server-only";

import { getStripeClient } from "@/backend/integrations/stripe/client";
import { recordAuditEvent } from "@/backend/modules/audit/service";
import { authorizePlatformSuperAdmin } from "@/backend/security/platform-access";
import { getServerEnv } from "@/config/env";
import {
  billingCurrency,
  billingIntervals,
  planDefinitions,
  planKeys,
  type BillingInterval,
} from "@/shared/constants/plans";
import type { PlanPricingInput } from "@/shared/validations/billing";
import * as repository from "./repository";

const portalOwner = "ecompee";

async function toPricing() {
  const prices = await repository.listActivePlanPrices();
  return {
    stripeReady: Boolean(getServerEnv().STRIPE_SECRET_KEY),
    plans: planKeys.map((key) => ({
      ...planDefinitions[key],
      prices: Object.fromEntries(
        billingIntervals.map((interval) => [
          interval,
          prices.find((price) => price.plan === key && price.interval === interval)?.amountCents ??
            null,
        ]),
      ) as Record<BillingInterval, number | null>,
    })),
  };
}

export async function findPortalConfigurationId() {
  const { data } = await getStripeClient().billingPortal.configurations.list({
    active: true,
    limit: 100,
  });
  return data.find((item) => item.metadata?.app === portalOwner)?.id;
}

async function syncPortalPlans() {
  const products = new Map<string, string[]>();
  for (const price of await repository.listActivePlanPrices())
    products.set(price.stripeProductId, [
      ...(products.get(price.stripeProductId) ?? []),
      price.stripePriceId,
    ]);
  const features = {
    invoice_history: { enabled: true },
    payment_method_update: { enabled: true },
    subscription_cancel: { enabled: true, mode: "at_period_end" as const },
    subscription_update: {
      enabled: true,
      default_allowed_updates: ["price" as const],
      products: [...products].map(([product, prices]) => ({ product, prices })),
    },
  };
  const existing = await findPortalConfigurationId();
  const configurations = getStripeClient().billingPortal.configurations;
  if (existing) await configurations.update(existing, { features });
  else await configurations.create({ features, metadata: { app: portalOwner } });
}

export async function getPlanPricing() {
  const access = await authorizePlatformSuperAdmin();
  if (!access.allowed) return access;
  return { allowed: true as const, pricing: await toPricing() };
}

export async function updatePlanPricing(input: PlanPricingInput) {
  const access = await authorizePlatformSuperAdmin();
  if (!access.allowed) return access;
  if (!getServerEnv().STRIPE_SECRET_KEY)
    return { allowed: false as const, reason: "not_configured" as const };

  const stripe = getStripeClient();
  let changed = false;
  for (const { plan, interval, amount } of input.prices) {
    const amountCents = Math.round(amount * 100);
    const current = await repository.findActivePlanPrice(plan, interval);
    if (current?.amountCents === amountCents) continue;

    const stripeProductId =
      (await repository.findPlanProductId(plan)) ??
      (
        await stripe.products.create({
          name: `ECOMPEE ${planDefinitions[plan].name}`,
          metadata: { plan },
        })
      ).id;
    const price = await stripe.prices.create({
      product: stripeProductId,
      currency: billingCurrency,
      unit_amount: amountCents,
      recurring: { interval: interval === "monthly" ? "month" : "year" },
      metadata: { plan, interval },
    });
    await repository.replaceActivePlanPrice({
      plan,
      interval,
      amountCents,
      stripePriceId: price.id,
      stripeProductId,
      createdBy: access.userId,
    });
    changed = true;
    if (current)
      await stripe.prices.update(current.stripePriceId, { active: false }).catch(() => undefined);
  }

  if (changed)
    await recordAuditEvent({
      action: "settings.plan_prices_updated",
      actorType: "user",
      actorUserId: access.userId,
      targetType: "platform_settings",
    });

  let portalSynced = true;
  try {
    await syncPortalPlans();
  } catch {
    portalSynced = false;
  }
  return { allowed: true as const, pricing: await toPricing(), portalSynced };
}
