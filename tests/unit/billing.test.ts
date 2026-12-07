import { beforeEach, describe, expect, it, vi } from "vitest";
import { Types } from "mongoose";
import { checkoutInputSchema } from "@/shared/validations/billing";

const {
  authorizePlatformSuperAdmin,
  recordAuditEvent,
  authorizeCurrentTenantAccess,
  requireSession,
  stripe,
  verifyStripeWebhook,
  env,
  repository,
} = vi.hoisted(() => ({
  authorizePlatformSuperAdmin: vi.fn(),
  recordAuditEvent: vi.fn(),
  authorizeCurrentTenantAccess: vi.fn(),
  requireSession: vi.fn(),
  verifyStripeWebhook: vi.fn(),
  stripe: {
    checkout: { sessions: { create: vi.fn() } },
    billingPortal: {
      sessions: { create: vi.fn() },
      configurations: { list: vi.fn(), create: vi.fn(), update: vi.fn() },
    },
    products: { create: vi.fn() },
    prices: { create: vi.fn(), update: vi.fn() },
  },
  env: {
    APP_URL: "https://app.example.test",
    STRIPE_SECRET_KEY: "sk_test_fake" as string | undefined,
    STRIPE_WEBHOOK_SECRET: "whsec_fake" as string | undefined,
  },
  repository: {
    findSubscription: vi.fn(),
    findSubscriptionByCustomer: vi.fn(),
    organizationExists: vi.fn(),
    claimStripeEvent: vi.fn(),
    releaseStripeEvent: vi.fn(),
    saveSubscription: vi.fn(),
    listActivePlanPrices: vi.fn(),
    findActivePlanPrice: vi.fn(),
    findPlanPriceByStripeId: vi.fn(),
    findPlanProductId: vi.fn(),
    replaceActivePlanPrice: vi.fn(),
  },
}));

vi.mock("@/backend/database/mongoose", () => ({ connectDatabase: vi.fn() }));
vi.mock("@/backend/auth/session", () => ({ requireSession }));
vi.mock("@/backend/security/tenant-access", () => ({ authorizeCurrentTenantAccess }));
vi.mock("@/backend/integrations/stripe/client", () => ({
  getStripeClient: () => stripe,
  verifyStripeWebhook,
}));
vi.mock("@/config/env", () => ({ getServerEnv: () => env }));
vi.mock("@/backend/modules/billing/repository", () => repository);
vi.mock("@/backend/security/platform-access", () => ({ authorizePlatformSuperAdmin }));
vi.mock("@/backend/modules/audit/service", () => ({ recordAuditEvent }));

import {
  getBillingOverview,
  handleStripeWebhook,
  openBillingPortal,
  startCheckout,
} from "@/backend/modules/billing/service";
import { getPlanPricing, updatePlanPricing } from "@/backend/modules/billing/pricing-service";
import { planPricingInputSchema } from "@/shared/validations/billing";

const organizationId = new Types.ObjectId().toString();
const otherOrganizationId = new Types.ObjectId().toString();
const periodEnd = 1_800_000_000;
const price = (plan: string, interval: string, stripePriceId: string, amountCents: number) => ({
  plan,
  interval,
  stripePriceId,
  amountCents,
  stripeProductId: `prod_${plan}`,
});
const activePrices = [
  price("starter", "monthly", "price_starter_month", 4900),
  price("starter", "annual", "price_starter_year", 49000),
  price("professional", "monthly", "price_pro_month", 9900),
];

function subscriptionEvent(
  type: string,
  overrides: Record<string, unknown> = {},
  created = 1_790_000_000,
) {
  return {
    id: `evt_${type}_${created}`,
    type,
    created,
    data: {
      object: {
        id: "sub_123",
        customer: "cus_123",
        status: "active",
        cancel_at_period_end: false,
        metadata: { organizationId },
        items: { data: [{ price: { id: "price_pro_month" }, current_period_end: periodEnd }] },
        ...overrides,
      },
    },
  };
}

beforeEach(() => {
  vi.clearAllMocks();
  Object.assign(env, {
    STRIPE_SECRET_KEY: "sk_test_fake",
    STRIPE_WEBHOOK_SECRET: "whsec_fake",
  });
  authorizeCurrentTenantAccess.mockResolvedValue({
    allowed: true,
    organizationId,
    role: "contractor_admin",
    isOwner: true,
  });
  requireSession.mockResolvedValue({
    authenticated: true,
    user: { id: new Types.ObjectId().toString(), email: "owner@example.test" },
  });
  repository.listActivePlanPrices.mockResolvedValue(activePrices);
  repository.findActivePlanPrice.mockImplementation(async (plan, interval) => {
    return activePrices.find((item) => item.plan === plan && item.interval === interval) ?? null;
  });
  repository.findPlanPriceByStripeId.mockImplementation(async (id) => {
    return activePrices.find((item) => item.stripePriceId === id) ?? null;
  });
  repository.findPlanProductId.mockImplementation(async (plan) => `prod_${plan}`);
  authorizePlatformSuperAdmin.mockResolvedValue({ allowed: true, userId: "admin_1" });
  stripe.billingPortal.configurations.list.mockResolvedValue({ data: [] });
  stripe.billingPortal.configurations.create.mockResolvedValue({});
  stripe.products.create.mockResolvedValue({ id: "prod_new" });
  stripe.prices.create.mockResolvedValue({ id: "price_new" });
  stripe.prices.update.mockResolvedValue({});
  repository.findSubscription.mockResolvedValue(null);
  repository.findSubscriptionByCustomer.mockResolvedValue(null);
  repository.organizationExists.mockResolvedValue(true);
  repository.claimStripeEvent.mockResolvedValue(true);
  repository.saveSubscription.mockResolvedValue(true);
  stripe.checkout.sessions.create.mockResolvedValue({ url: "https://checkout.example.test/s/1" });
  stripe.billingPortal.sessions.create.mockResolvedValue({
    url: "https://portal.example.test/p/1",
  });
});

describe("checkout input", () => {
  it("accepts listed plans and billing periods only", () => {
    expect(checkoutInputSchema.safeParse({ plan: "starter", interval: "annual" }).success).toBe(
      true,
    );
    expect(checkoutInputSchema.safeParse({ plan: "enterprise", interval: "annual" }).success).toBe(
      false,
    );
    expect(checkoutInputSchema.safeParse({ plan: "starter", interval: "weekly" }).success).toBe(
      false,
    );
  });
});

describe("stripe webhook", () => {
  it("refuses a missing or invalid signature and stores nothing", async () => {
    expect(await handleStripeWebhook("{}", null)).toEqual({ status: "invalid" });
    verifyStripeWebhook.mockImplementation(() => {
      throw new Error("bad signature");
    });
    expect(await handleStripeWebhook("{}", "t=1,v1=bad")).toEqual({ status: "invalid" });
    expect(repository.claimStripeEvent).not.toHaveBeenCalled();
    expect(repository.saveSubscription).not.toHaveBeenCalled();
  });

  it("does nothing when the webhook secret is not configured", async () => {
    env.STRIPE_WEBHOOK_SECRET = undefined;
    expect(await handleStripeWebhook("{}", "sig")).toEqual({ status: "not_configured" });
    expect(verifyStripeWebhook).not.toHaveBeenCalled();
  });

  it("activates the right organization with plan, period and status", async () => {
    verifyStripeWebhook.mockReturnValue(subscriptionEvent("customer.subscription.created"));
    expect(await handleStripeWebhook("{}", "sig")).toEqual({ status: "processed" });

    const [savedOrganization, values, eventAt] = repository.saveSubscription.mock.calls[0];
    expect(savedOrganization).toBe(organizationId);
    expect(values).toMatchObject({
      stripeCustomerId: "cus_123",
      stripeSubscriptionId: "sub_123",
      status: "active",
      plan: "professional",
      interval: "monthly",
      cancelAtPeriodEnd: false,
    });
    expect(values.currentPeriodEnd).toEqual(new Date(periodEnd * 1000));
    expect(eventAt).toEqual(new Date(1_790_000_000 * 1000));
  });

  it("renews, flags payment failure and records a scheduled cancellation", async () => {
    verifyStripeWebhook.mockReturnValue(
      subscriptionEvent("customer.subscription.updated", { status: "past_due" }),
    );
    await handleStripeWebhook("{}", "sig");
    expect(repository.saveSubscription.mock.calls[0][1]).toMatchObject({ status: "past_due" });

    repository.claimStripeEvent.mockResolvedValue(true);
    verifyStripeWebhook.mockReturnValue(
      subscriptionEvent(
        "customer.subscription.updated",
        { cancel_at_period_end: true },
        1_790_000_500,
      ),
    );
    await handleStripeWebhook("{}", "sig");
    expect(repository.saveSubscription.mock.calls[1][1]).toMatchObject({
      status: "active",
      cancelAtPeriodEnd: true,
    });
  });

  it("cancels when Stripe deletes the subscription", async () => {
    verifyStripeWebhook.mockReturnValue(
      subscriptionEvent("customer.subscription.deleted", { status: "canceled" }),
    );
    await handleStripeWebhook("{}", "sig");
    expect(repository.saveSubscription.mock.calls[0][1]).toMatchObject({ status: "canceled" });
  });

  it("never changes access twice for the same event", async () => {
    verifyStripeWebhook.mockReturnValue(subscriptionEvent("customer.subscription.created"));
    repository.claimStripeEvent.mockResolvedValueOnce(true).mockResolvedValueOnce(false);

    expect(await handleStripeWebhook("{}", "sig")).toEqual({ status: "processed" });
    expect(await handleStripeWebhook("{}", "sig")).toEqual({ status: "duplicate" });
    expect(repository.saveSubscription).toHaveBeenCalledTimes(1);
  });

  it("releases the event so Stripe can retry when processing fails", async () => {
    verifyStripeWebhook.mockReturnValue(subscriptionEvent("customer.subscription.created"));
    repository.saveSubscription.mockRejectedValue(new Error("database down"));

    await expect(handleStripeWebhook("{}", "sig")).rejects.toThrow("database down");
    expect(repository.releaseStripeEvent).toHaveBeenCalledWith(
      "evt_customer.subscription.created_1790000000",
    );
  });

  it("finds the organization from the customer when metadata is missing and ignores unknown ones", async () => {
    verifyStripeWebhook.mockReturnValue(
      subscriptionEvent("customer.subscription.updated", { metadata: {} }),
    );
    repository.findSubscriptionByCustomer.mockResolvedValue({
      organizationId: new Types.ObjectId(otherOrganizationId),
    });
    await handleStripeWebhook("{}", "sig");
    expect(repository.saveSubscription.mock.calls[0][0]).toBe(otherOrganizationId);

    repository.saveSubscription.mockClear();
    repository.findSubscriptionByCustomer.mockResolvedValue(null);
    await handleStripeWebhook("{}", "sig");
    expect(repository.saveSubscription).not.toHaveBeenCalled();
  });

  it("ignores a metadata organization that does not exist", async () => {
    repository.organizationExists.mockResolvedValue(false);
    verifyStripeWebhook.mockReturnValue(subscriptionEvent("customer.subscription.created"));
    await handleStripeWebhook("{}", "sig");
    expect(repository.saveSubscription).not.toHaveBeenCalled();
  });

  it("links the customer after checkout without setting an active status", async () => {
    verifyStripeWebhook.mockReturnValue({
      id: "evt_checkout",
      type: "checkout.session.completed",
      created: 1_790_000_000,
      data: {
        object: {
          client_reference_id: organizationId,
          customer: "cus_123",
          subscription: "sub_123",
        },
      },
    });
    await handleStripeWebhook("{}", "sig");

    const [savedOrganization, values, , onInsert] = repository.saveSubscription.mock.calls[0];
    expect(savedOrganization).toBe(organizationId);
    expect(values).toEqual({ stripeCustomerId: "cus_123", stripeSubscriptionId: "sub_123" });
    expect(onInsert).toEqual({ status: "incomplete" });
  });

  it("claims and ignores events it does not use", async () => {
    verifyStripeWebhook.mockReturnValue({
      id: "evt_other",
      type: "invoice.paid",
      created: 1,
      data: {},
    });
    expect(await handleStripeWebhook("{}", "sig")).toEqual({ status: "processed" });
    expect(repository.saveSubscription).not.toHaveBeenCalled();
  });
});

describe("startCheckout", () => {
  it("creates a hosted checkout for the verified organization only", async () => {
    const result = await startCheckout(otherOrganizationId, {
      plan: "starter",
      interval: "annual",
    });

    expect(result).toEqual({ allowed: true, url: "https://checkout.example.test/s/1" });
    expect(authorizeCurrentTenantAccess).toHaveBeenCalledWith(
      otherOrganizationId,
      "organization:manage",
    );
    const session = stripe.checkout.sessions.create.mock.calls[0][0];
    expect(session).toMatchObject({
      mode: "subscription",
      line_items: [{ price: "price_starter_year", quantity: 1 }],
      client_reference_id: organizationId,
      customer_email: "owner@example.test",
      subscription_data: { metadata: { organizationId } },
    });
    expect(session.success_url).toBe(
      `https://app.example.test/workspace/${organizationId}/billing?checkout=success`,
    );
  });

  it("reuses the existing Stripe customer", async () => {
    repository.findSubscription.mockResolvedValue({
      status: "canceled",
      stripeCustomerId: "cus_123",
    });
    await startCheckout(organizationId, { plan: "professional", interval: "monthly" });
    const session = stripe.checkout.sessions.create.mock.calls[0][0];
    expect(session.customer).toBe("cus_123");
    expect(session.customer_email).toBeUndefined();
  });

  it("refuses staff, reviewers and other workspaces", async () => {
    authorizeCurrentTenantAccess.mockResolvedValue({ allowed: false, reason: "forbidden" });
    expect(await startCheckout(organizationId, { plan: "starter", interval: "monthly" })).toEqual({
      allowed: false,
      reason: "forbidden",
    });
    authorizeCurrentTenantAccess.mockResolvedValue({
      allowed: true,
      organizationId,
      role: "contractor_admin",
      isOwner: false,
    });
    expect(await startCheckout(organizationId, { plan: "starter", interval: "monthly" })).toEqual({
      allowed: false,
      reason: "forbidden",
    });
    expect(stripe.checkout.sessions.create).not.toHaveBeenCalled();
  });

  it("does not start a second subscription", async () => {
    repository.findSubscription.mockResolvedValue({
      status: "active",
      stripeCustomerId: "cus_123",
    });
    expect(await startCheckout(organizationId, { plan: "starter", interval: "monthly" })).toEqual({
      allowed: false,
      reason: "already_subscribed",
    });
    expect(stripe.checkout.sessions.create).not.toHaveBeenCalled();
  });

  it("says checkout is not configured when the price or key is missing", async () => {
    expect(
      await startCheckout(organizationId, { plan: "professional", interval: "annual" }),
    ).toEqual({ allowed: false, reason: "not_configured" });
    env.STRIPE_SECRET_KEY = undefined;
    expect(await startCheckout(organizationId, { plan: "starter", interval: "monthly" })).toEqual({
      allowed: false,
      reason: "not_configured",
    });
  });
});

describe("openBillingPortal", () => {
  it("opens the portal for the organization's own customer", async () => {
    repository.findSubscription.mockResolvedValue({
      status: "active",
      stripeCustomerId: "cus_123",
    });
    expect(await openBillingPortal(organizationId)).toEqual({
      allowed: true,
      url: "https://portal.example.test/p/1",
    });
    expect(stripe.billingPortal.sessions.create).toHaveBeenCalledWith({
      customer: "cus_123",
      return_url: `https://app.example.test/workspace/${organizationId}/billing`,
    });
  });

  it("refuses when there is no subscription or the user is not the owner", async () => {
    expect(await openBillingPortal(organizationId)).toEqual({
      allowed: false,
      reason: "no_subscription",
    });
    authorizeCurrentTenantAccess.mockResolvedValue({ allowed: false, reason: "forbidden" });
    expect(await openBillingPortal(otherOrganizationId)).toEqual({
      allowed: false,
      reason: "forbidden",
    });
  });
});

describe("getBillingOverview", () => {
  it("lists the plans, the configured prices and the current subscription", async () => {
    repository.findSubscription.mockResolvedValue({
      plan: "professional",
      interval: "monthly",
      status: "active",
      currentPeriodEnd: new Date(periodEnd * 1000),
      cancelAtPeriodEnd: false,
      stripeCustomerId: "cus_123",
    });
    const result = await getBillingOverview(organizationId);
    if (!result.allowed) throw new Error("Expected access");

    expect(result.overview.plans.map((plan) => plan.key)).toEqual(["starter", "professional"]);
    expect(result.overview.plans[0].limits).toEqual({ subcontractors: 10, workers: 50, staff: 2 });
    expect(result.overview.availablePrices).toEqual([
      { plan: "starter", interval: "monthly", amountCents: 4900 },
      { plan: "starter", interval: "annual", amountCents: 49000 },
      { plan: "professional", interval: "monthly", amountCents: 9900 },
    ]);
    expect(result.overview.subscription).toMatchObject({
      planName: "Professional",
      status: "active",
      hasPortal: true,
    });
    expect(repository.findSubscription).toHaveBeenCalledWith(organizationId);
  });

  it("shows no subscription for a new workspace and refuses non-owners", async () => {
    const result = await getBillingOverview(organizationId);
    if (!result.allowed) throw new Error("Expected access");
    expect(result.overview.subscription).toBeNull();

    authorizeCurrentTenantAccess.mockResolvedValue({ allowed: false, reason: "forbidden" });
    expect(await getBillingOverview(otherOrganizationId)).toEqual({
      allowed: false,
      reason: "forbidden",
    });
  });
});

describe("plan pricing", () => {
  it("accepts sensible euro amounts only", () => {
    const check = (amount: number) =>
      planPricingInputSchema.safeParse({
        prices: [{ plan: "starter", interval: "monthly", amount }],
      }).success;
    expect(check(49.99)).toBe(true);
    expect(check(0)).toBe(false);
    expect(check(49.999)).toBe(false);
    expect(check(Number.NaN)).toBe(false);
    expect(planPricingInputSchema.safeParse({ prices: [] }).success).toBe(false);
  });

  it("refuses anyone who is not a Super Admin", async () => {
    authorizePlatformSuperAdmin.mockResolvedValue({ allowed: false, reason: "forbidden" });
    expect(await getPlanPricing()).toEqual({ allowed: false, reason: "forbidden" });
    expect(
      await updatePlanPricing({ prices: [{ plan: "starter", interval: "monthly", amount: 1 }] }),
    ).toEqual({ allowed: false, reason: "forbidden" });
    expect(stripe.prices.create).not.toHaveBeenCalled();
    expect(repository.replaceActivePlanPrice).not.toHaveBeenCalled();
  });

  it("creates a Stripe price only for changed amounts and archives the old one", async () => {
    const result = await updatePlanPricing({
      prices: [
        { plan: "starter", interval: "monthly", amount: 59.5 },
        { plan: "starter", interval: "annual", amount: 490 },
      ],
    });
    expect(result).toMatchObject({ allowed: true, portalSynced: true });
    expect(stripe.prices.create).toHaveBeenCalledTimes(1);
    expect(stripe.prices.create.mock.calls[0][0]).toMatchObject({
      product: "prod_starter",
      currency: "eur",
      unit_amount: 5950,
      recurring: { interval: "month" },
    });
    expect(repository.replaceActivePlanPrice).toHaveBeenCalledWith(
      expect.objectContaining({ stripePriceId: "price_new", amountCents: 5950 }),
    );
    expect(stripe.prices.update).toHaveBeenCalledWith("price_starter_month", { active: false });
    expect(recordAuditEvent).toHaveBeenCalledWith(
      expect.objectContaining({ action: "settings.plan_prices_updated" }),
    );
    expect(stripe.billingPortal.configurations.create).toHaveBeenCalledTimes(1);
  });

  it("creates the Stripe product the first time a plan is priced", async () => {
    repository.findPlanProductId.mockResolvedValue(undefined);
    await updatePlanPricing({
      prices: [{ plan: "professional", interval: "annual", amount: 990 }],
    });
    expect(stripe.products.create).toHaveBeenCalledTimes(1);
    expect(stripe.prices.create.mock.calls[0][0]).toMatchObject({
      product: "prod_new",
      recurring: { interval: "year" },
    });
    expect(stripe.prices.update).not.toHaveBeenCalled();
  });

  it("reports a portal failure without losing the saved price", async () => {
    stripe.billingPortal.configurations.create.mockRejectedValue(new Error("portal"));
    const result = await updatePlanPricing({
      prices: [{ plan: "starter", interval: "monthly", amount: 60 }],
    });
    expect(result).toMatchObject({ allowed: true, portalSynced: false });
    expect(repository.replaceActivePlanPrice).toHaveBeenCalled();
  });

  it("saves nothing without a Stripe key", async () => {
    env.STRIPE_SECRET_KEY = undefined;
    expect(
      await updatePlanPricing({ prices: [{ plan: "starter", interval: "monthly", amount: 60 }] }),
    ).toEqual({ allowed: false, reason: "not_configured" });
    expect(stripe.prices.create).not.toHaveBeenCalled();
  });
});
