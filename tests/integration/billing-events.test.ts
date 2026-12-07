import { existsSync } from "node:fs";
import mongoose, { Types } from "mongoose";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

if (!process.env.MONGODB_URI && existsSync(".env.local")) process.loadEnvFile(".env.local");
const mongoUri = process.env.MONGODB_URI;
const dbName = `ecompee_eco15_${Date.now()}`;

const organizationA = new Types.ObjectId();
const organizationB = new Types.ObjectId();

describe.skipIf(!mongoUri)("billing events against a real database", () => {
  beforeAll(async () => {
    await mongoose.connect(mongoUri!, { dbName, serverSelectionTimeoutMS: 10_000 });
    const { PlanPrice, ProcessedStripeEvent, Subscription } =
      await import("@/backend/modules/billing/model");
    await Promise.all([PlanPrice.init(), ProcessedStripeEvent.init(), Subscription.init()]);
  });

  afterAll(async () => {
    if (mongoose.connection.db && dbName.startsWith("ecompee_eco15_"))
      await mongoose.connection.db.dropDatabase();
    await mongoose.disconnect();
  });

  it("accepts a Stripe event once and refuses the same event again", async () => {
    const billing = await import("@/backend/modules/billing/repository");
    const at = new Date();
    expect(await billing.claimStripeEvent("evt_once", "customer.subscription.created", at)).toBe(
      true,
    );
    expect(await billing.claimStripeEvent("evt_once", "customer.subscription.created", at)).toBe(
      false,
    );
    await billing.releaseStripeEvent("evt_once");
    expect(await billing.claimStripeEvent("evt_once", "customer.subscription.created", at)).toBe(
      true,
    );
  });

  it("ignores an older event that arrives after a newer one", async () => {
    const billing = await import("@/backend/modules/billing/repository");
    const organizationId = organizationA.toString();
    const older = new Date("2027-03-01T10:00:00Z");
    const newer = new Date("2027-03-01T10:05:00Z");

    expect(
      await billing.saveSubscription(organizationId, { status: "active", plan: "starter" }, newer),
    ).toBe(true);
    expect(await billing.saveSubscription(organizationId, { status: "past_due" }, older)).toBe(
      false,
    );

    const stored = await billing.findSubscription(organizationId);
    expect(stored).toMatchObject({ status: "active", plan: "starter" });
    expect(stored?.lastEventAt).toEqual(newer);

    const latest = new Date("2027-03-01T10:10:00Z");
    expect(await billing.saveSubscription(organizationId, { status: "canceled" }, latest)).toBe(
      true,
    );
    expect((await billing.findSubscription(organizationId))?.status).toBe("canceled");
  });

  it("keeps each organization's subscription separate", async () => {
    const billing = await import("@/backend/modules/billing/repository");
    const at = new Date("2027-04-01T09:00:00Z");
    await billing.saveSubscription(
      organizationB.toString(),
      { status: "active", plan: "professional", stripeCustomerId: "cus_b" },
      at,
    );

    const forB = await billing.findSubscription(organizationB.toString());
    const forA = await billing.findSubscription(organizationA.toString());
    expect(forB).toMatchObject({ plan: "professional", status: "active" });
    expect(forA?.plan).toBe("starter");
    expect((await billing.findSubscriptionByCustomer("cus_b"))?.organizationId.toString()).toBe(
      organizationB.toString(),
    );
  });

  it("does not let a checkout link overwrite a subscription that is already active", async () => {
    const billing = await import("@/backend/modules/billing/repository");
    const organizationId = new Types.ObjectId().toString();
    const at = new Date("2027-05-01T09:00:00Z");

    await billing.saveSubscription(organizationId, { status: "active", plan: "starter" }, at);
    await billing.saveSubscription(organizationId, { stripeCustomerId: "cus_late" }, at, {
      status: "incomplete",
    });

    expect(await billing.findSubscription(organizationId)).toMatchObject({
      status: "active",
      stripeCustomerId: "cus_late",
    });
  });

  it("keeps one current price per plan and still recognises replaced prices", async () => {
    const billing = await import("@/backend/modules/billing/repository");
    const base = {
      plan: "starter" as const,
      interval: "monthly" as const,
      stripeProductId: "prod_starter",
      createdBy: new Types.ObjectId().toString(),
    };
    await billing.replaceActivePlanPrice({ ...base, amountCents: 4900, stripePriceId: "p_old" });
    await billing.replaceActivePlanPrice({ ...base, amountCents: 5900, stripePriceId: "p_new" });

    expect(await billing.listActivePlanPrices()).toHaveLength(1);
    expect(await billing.findActivePlanPrice("starter", "monthly")).toMatchObject({
      stripePriceId: "p_new",
      amountCents: 5900,
    });
    expect(await billing.findPlanPriceByStripeId("p_old")).toMatchObject({
      plan: "starter",
      active: false,
    });
  });
});
