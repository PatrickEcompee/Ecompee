import { apiRequest, jsonBody } from "@/frontend/lib/api-client";
import { apiRoutes } from "@/shared/routes/api";
import type {
  BillingInterval,
  PlanDefinition,
  PlanKey,
  SubscriptionStatus,
} from "@/shared/constants/plans";
import type { CheckoutInput } from "@/shared/validations/billing";

export type BillingOverview = {
  billingContact: string | null;
  plans: PlanDefinition[];
  availablePrices: { plan: PlanKey; interval: BillingInterval; amountCents: number }[];
  subscription: {
    plan: PlanKey | null;
    planName: string | null;
    interval: BillingInterval | null;
    status: SubscriptionStatus;
    currentPeriodEnd: string | null;
    cancelAtPeriodEnd: boolean;
    hasPortal: boolean;
  } | null;
};

export const getBillingOverview = (organizationId: string) =>
  apiRequest<BillingOverview>(apiRoutes.organization(organizationId).billing());

export const startBillingCheckout = (organizationId: string, input: CheckoutInput) =>
  apiRequest<{ url: string }>(apiRoutes.organization(organizationId).billingCheckout(), {
    method: "POST",
    body: jsonBody(input),
  });

export const openBillingPortal = (organizationId: string) =>
  apiRequest<{ url: string }>(apiRoutes.organization(organizationId).billingPortal(), {
    method: "POST",
  });
