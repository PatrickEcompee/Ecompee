export const planKeys = ["starter", "professional"] as const;
export type PlanKey = (typeof planKeys)[number];

export const billingCurrency = "eur";

export const billingIntervals = ["monthly", "annual"] as const;
export type BillingInterval = (typeof billingIntervals)[number];

export const subscriptionStatuses = [
  "incomplete",
  "trialing",
  "active",
  "past_due",
  "unpaid",
  "canceled",
  "incomplete_expired",
  "paused",
] as const;
export type SubscriptionStatus = (typeof subscriptionStatuses)[number];

export const activeSubscriptionStatuses: readonly SubscriptionStatus[] = [
  "trialing",
  "active",
  "past_due",
];

export type PlanDefinition = {
  key: PlanKey;
  name: string;
  limits: { subcontractors: number; workers: number; staff: number };
};

export const planDefinitions: Record<PlanKey, PlanDefinition> = {
  starter: {
    key: "starter",
    name: "Starter",
    limits: { subcontractors: 10, workers: 50, staff: 2 },
  },
  professional: {
    key: "professional",
    name: "Professional",
    limits: { subcontractors: 50, workers: 250, staff: 10 },
  },
};

export const formatPrice = (amountCents: number) =>
  new Intl.NumberFormat("en-IE", { style: "currency", currency: billingCurrency }).format(
    amountCents / 100,
  );
