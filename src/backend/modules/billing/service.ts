import "server-only";

import type Stripe from "stripe";
import { requireSession } from "@/backend/auth/session";
import { connectDatabase } from "@/backend/database/mongoose";
import { getStripeClient, verifyStripeWebhook } from "@/backend/integrations/stripe/client";
import { authorizeCurrentTenantAccess } from "@/backend/security/tenant-access";
import { getServerEnv } from "@/config/env";
import {
  activeSubscriptionStatuses,
  planDefinitions,
  planKeys,
  subscriptionStatuses,
  type SubscriptionStatus,
} from "@/shared/constants/plans";
import type { CheckoutInput } from "@/shared/validations/billing";
import { findPortalConfigurationId } from "./pricing-service";
import * as repository from "./repository";

async function authorizeBilling(organizationId: string) {
  const access = await authorizeCurrentTenantAccess(organizationId, "organization:manage");
  if (!access.allowed) return access;
  if (!access.isOwner) return { allowed: false as const, reason: "forbidden" as const };
  return access;
}

export async function getBillingOverview(organizationId: string) {
  const access = await authorizeBilling(organizationId);
  if (!access.allowed) return access;
  const record = await repository.findSubscription(access.organizationId);
  const prices = await repository.listActivePlanPrices();
  const auth = await requireSession();
  const plan = record?.plan ? planDefinitions[record.plan] : null;
  return {
    allowed: true as const,
    overview: {
      billingContact: auth.authenticated ? auth.user.email : null,
      plans: planKeys.map((key) => planDefinitions[key]),
      availablePrices: prices.map(({ plan, interval, amountCents }) => ({
        plan,
        interval,
        amountCents,
      })),
      subscription: record
        ? {
            plan: record.plan ?? null,
            planName: plan?.name ?? null,
            interval: record.interval ?? null,
            status: record.status,
            currentPeriodEnd: record.currentPeriodEnd?.toISOString() ?? null,
            cancelAtPeriodEnd: record.cancelAtPeriodEnd ?? false,
            hasPortal: Boolean(record.stripeCustomerId),
          }
        : null,
    },
  };
}

export async function startCheckout(organizationId: string, input: CheckoutInput) {
  const access = await authorizeBilling(organizationId);
  if (!access.allowed) return access;
  const priceId = (await repository.findActivePlanPrice(input.plan, input.interval))?.stripePriceId;
  if (!priceId || !getServerEnv().STRIPE_SECRET_KEY)
    return { allowed: false as const, reason: "not_configured" as const };

  const existing = await repository.findSubscription(access.organizationId);
  if (existing && activeSubscriptionStatuses.includes(existing.status))
    return { allowed: false as const, reason: "already_subscribed" as const };

  const auth = await requireSession();
  if (!auth.authenticated) return { allowed: false as const, reason: "unauthenticated" as const };

  const appUrl = getServerEnv().APP_URL;
  const workspaceUrl = `${appUrl}/workspace/${access.organizationId}/billing`;
  const session = await getStripeClient().checkout.sessions.create({
    mode: "subscription",
    line_items: [{ price: priceId, quantity: 1 }],
    client_reference_id: access.organizationId,
    ...(existing?.stripeCustomerId
      ? { customer: existing.stripeCustomerId }
      : { customer_email: auth.user.email }),
    subscription_data: { metadata: { organizationId: access.organizationId } },
    success_url: `${workspaceUrl}?checkout=success`,
    cancel_url: `${workspaceUrl}?checkout=cancelled`,
  });
  if (!session.url) return { allowed: false as const, reason: "not_configured" as const };
  return { allowed: true as const, url: session.url };
}

export async function openBillingPortal(organizationId: string) {
  const access = await authorizeBilling(organizationId);
  if (!access.allowed) return access;
  if (!getServerEnv().STRIPE_SECRET_KEY)
    return { allowed: false as const, reason: "not_configured" as const };
  const existing = await repository.findSubscription(access.organizationId);
  if (!existing?.stripeCustomerId)
    return { allowed: false as const, reason: "no_subscription" as const };

  const configuration = await findPortalConfigurationId();
  const session = await getStripeClient().billingPortal.sessions.create({
    ...(configuration ? { configuration } : {}),
    customer: existing.stripeCustomerId,
    return_url: `${getServerEnv().APP_URL}/workspace/${access.organizationId}/billing`,
  });
  return { allowed: true as const, url: session.url };
}

const asId = (value: string | { id: string } | null | undefined) =>
  typeof value === "string" ? value : (value?.id ?? undefined);

async function resolveOrganizationId(subscription: Stripe.Subscription) {
  const fromMetadata = subscription.metadata?.organizationId;
  if (fromMetadata && (await repository.organizationExists(fromMetadata))) return fromMetadata;
  const customerId = asId(subscription.customer);
  if (!customerId) return null;
  const linked = await repository.findSubscriptionByCustomer(customerId);
  return linked ? linked.organizationId.toString() : null;
}

async function applyEvent(event: Stripe.Event) {
  const eventAt = new Date(event.created * 1000);

  if (event.type === "checkout.session.completed") {
    const session = event.data.object;
    const organizationId = session.client_reference_id;
    const customerId = asId(session.customer);
    if (!organizationId || !customerId || !(await repository.organizationExists(organizationId)))
      return;
    const subscriptionId = asId(session.subscription);
    await repository.saveSubscription(
      organizationId,
      {
        stripeCustomerId: customerId,
        ...(subscriptionId ? { stripeSubscriptionId: subscriptionId } : {}),
      },
      eventAt,
      { status: "incomplete" satisfies SubscriptionStatus },
    );
    return;
  }

  if (
    event.type === "customer.subscription.created" ||
    event.type === "customer.subscription.updated" ||
    event.type === "customer.subscription.deleted"
  ) {
    const subscription = event.data.object;
    const organizationId = await resolveOrganizationId(subscription);
    if (!organizationId) return;
    const item = subscription.items.data[0];
    const resolved = item ? await repository.findPlanPriceByStripeId(item.price.id) : null;
    const reported = subscription.status as SubscriptionStatus;
    const status: SubscriptionStatus =
      event.type === "customer.subscription.deleted"
        ? "canceled"
        : subscriptionStatuses.includes(reported)
          ? reported
          : "incomplete";
    await repository.saveSubscription(
      organizationId,
      {
        stripeCustomerId: asId(subscription.customer),
        stripeSubscriptionId: subscription.id,
        status,
        plan: resolved?.plan,
        interval: resolved?.interval,
        currentPeriodEnd: item ? new Date(item.current_period_end * 1000) : undefined,
        cancelAtPeriodEnd: subscription.cancel_at_period_end,
      },
      eventAt,
    );
  }
}

export async function handleStripeWebhook(rawBody: string, signature: string | null) {
  if (!getServerEnv().STRIPE_WEBHOOK_SECRET) return { status: "not_configured" as const };
  if (!signature) return { status: "invalid" as const };
  let event: Stripe.Event;
  try {
    event = verifyStripeWebhook(rawBody, signature);
  } catch {
    return { status: "invalid" as const };
  }

  await connectDatabase();
  const claimed = await repository.claimStripeEvent(event.id, event.type, new Date());
  if (!claimed) return { status: "duplicate" as const };
  try {
    await applyEvent(event);
  } catch (error) {
    await repository.releaseStripeEvent(event.id);
    throw error;
  }
  return { status: "processed" as const };
}
