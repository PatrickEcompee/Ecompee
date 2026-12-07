"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowRight, Check, CreditCard, Info, Sparkles } from "lucide-react";
import { PageHeading, documentPanel } from "@/frontend/features/workspace/documents-overview";
import { EmptyState } from "@/frontend/components/shared/empty-state";
import {
  getBillingOverview,
  openBillingPortal,
  startBillingCheckout,
  type BillingOverview,
} from "@/frontend/services/billing";
import {
  activeSubscriptionStatuses,
  billingIntervals,
  formatPrice,
  type BillingInterval,
  type PlanDefinition,
  type PlanKey,
} from "@/shared/constants/plans";
import { cn } from "@/shared/utils/cn";

const intervalLabels: Record<BillingInterval, string> = { monthly: "Monthly", annual: "Annual" };
const statusLabels: Record<string, string> = {
  active: "Active",
  trialing: "Trial",
  past_due: "Payment overdue",
  unpaid: "Unpaid",
  canceled: "Cancelled",
  incomplete: "Waiting for payment",
  incomplete_expired: "Expired",
  paused: "Paused",
};
const planDescriptions: Record<PlanKey, string> = {
  starter: "For small contractor teams getting document control in order.",
  professional: "For growing contractors managing multiple trades and reviewers.",
};
const planFeatures = (plan: PlanDefinition) => [
  `Up to ${plan.limits.subcontractors} subcontractors`,
  `Up to ${plan.limits.workers} workers`,
  `Up to ${plan.limits.staff} staff accounts`,
  "Secure upload links",
  "Email expiry reminders",
];
const managedFeatures = [
  "Multiple company workspaces",
  "Managed template configuration",
  "Onboarding and training",
  "Custom reminder defaults",
  "Dedicated account contact",
];

const planCard = cn(documentPanel, "relative flex flex-col p-4");
const eyebrow = "text-muted text-[11px] font-semibold tracking-[1.54px] uppercase";
const actionButton =
  "mt-auto flex h-9 w-full items-center justify-center gap-2 rounded-xl text-[12px] font-semibold disabled:cursor-not-allowed disabled:opacity-60";
const primaryAction = cn(actionButton, "bg-accent text-background");
const quietAction = cn(
  actionButton,
  "border-foreground/10 bg-foreground/[0.06] text-foreground border",
);
const secondaryButton =
  "border-foreground/10 bg-foreground/[0.04] text-foreground inline-flex h-9 items-center gap-2 rounded-xl border-[0.667px] px-4 text-[12px] font-semibold disabled:opacity-60";

const formatDate = (value: string) =>
  new Date(value).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "Europe/Dublin",
  });

function FeatureList({ items }: { items: string[] }) {
  return (
    <ul className="space-y-2 pt-4 pb-5">
      {items.map((item) => (
        <li key={item} className="text-muted flex items-start gap-2 text-[12px] leading-[18px]">
          <Check size={13} aria-hidden="true" className="text-accent mt-0.5 shrink-0" />
          {item}
        </li>
      ))}
    </ul>
  );
}

export function WorkspaceBilling({
  organizationId,
  workspaceName,
}: {
  organizationId: string;
  workspaceName?: string;
}) {
  const [overview, setOverview] = useState<BillingOverview | null>(null);
  const [state, setState] = useState<"loading" | "error" | "ready">("loading");
  const [interval, setInterval] = useState<BillingInterval>("monthly");
  const [busy, setBusy] = useState<string | null>(null);
  const [message, setMessage] = useState("");

  useEffect(() => {
    let active = true;
    getBillingOverview(organizationId)
      .then((result) => {
        if (!active) return;
        setOverview(result);
        if (result.subscription?.interval) setInterval(result.subscription.interval);
        setState("ready");
      })
      .catch(() => {
        if (active) setState("error");
      });
    return () => {
      active = false;
    };
  }, [organizationId]);

  async function go(key: string, request: () => Promise<{ url: string }>) {
    setBusy(key);
    setMessage("");
    try {
      const { url } = await request();
      window.location.assign(url);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Something went wrong. Try again.");
      setBusy(null);
    }
  }

  const subscription = overview?.subscription ?? null;
  const subscribed = Boolean(
    subscription && activeSubscriptionStatuses.includes(subscription.status),
  );
  const openPortal = (key: string) => go(key, () => openBillingPortal(organizationId));

  return (
    <>
      <PageHeading
        eyebrow="Subscription"
        title="Billing"
        description="Monthly or annual subscription controls for your workspace."
        action={
          <div
            role="group"
            aria-label="Billing period"
            className="border-foreground/10 bg-foreground/[0.04] flex gap-1 rounded-xl border-[0.667px] p-1"
          >
            {billingIntervals.map((option) => (
              <button
                key={option}
                type="button"
                aria-pressed={interval === option}
                onClick={() => setInterval(option)}
                className={cn(
                  "rounded-lg px-3 py-1.5 text-[12px] font-semibold",
                  interval === option ? "bg-accent text-background" : "text-muted",
                )}
              >
                {intervalLabels[option]}
              </button>
            ))}
          </div>
        }
      />

      {state === "loading" && (
        <div className={cn(documentPanel, "mt-4")}>
          <p role="status" className="text-muted px-4 py-10 text-center text-[12px] leading-[18px]">
            Loading billing details…
          </p>
        </div>
      )}
      {state === "error" && (
        <div className="pt-4">
          <EmptyState
            title="Billing is unavailable"
            description="Billing details could not be loaded. Please try again shortly."
          />
        </div>
      )}

      {overview && (
        <>
          <p className="border-accent/20 bg-accent/[0.06] text-muted mt-4 flex items-center gap-2 rounded-xl border-[0.667px] px-4 py-3 text-[11px] leading-4">
            <Info size={14} aria-hidden="true" className="text-accent shrink-0" />
            Payments are taken securely by Stripe. A price change applies to new subscriptions only.
          </p>

          {message && (
            <p role="alert" className="pt-3 text-[12px] text-[#f0736b]">
              {message}
            </p>
          )}

          <section aria-label="Choose a plan" className="grid gap-3 pt-4 lg:grid-cols-3">
            {overview.plans.map((plan) => {
              const price = overview.availablePrices.find(
                (item) => item.plan === plan.key && item.interval === interval,
              );
              const recommended = plan.key === "professional";
              const current = subscribed && subscription?.plan === plan.key;
              const samePeriod = current && subscription?.interval === interval;
              return (
                <article
                  key={plan.key}
                  aria-label={`${plan.name} plan`}
                  className={cn(planCard, recommended && "border-accent/40 bg-accent/[0.04]")}
                >
                  {recommended && (
                    <span className="bg-accent text-background absolute -top-2 left-4 rounded-full px-2.5 py-0.5 text-[9px] font-semibold tracking-[1px] uppercase">
                      Recommended
                    </span>
                  )}
                  <div className="flex items-center justify-between gap-2">
                    <h2 className="text-foreground text-[14px] font-semibold">{plan.name}</h2>
                    {current && (
                      <span className="bg-accent/10 text-accent rounded-full px-2 py-0.5 text-[9px] font-semibold tracking-[1px] uppercase">
                        Current
                      </span>
                    )}
                  </div>
                  <p className="text-muted min-h-9 pt-1.5 text-[11px] leading-[18px]">
                    {planDescriptions[plan.key]}
                  </p>
                  <p className="flex items-baseline gap-1 pt-3">
                    <span className="text-foreground font-[family-name:var(--font-display)] text-[28px] leading-9 font-semibold">
                      {price ? formatPrice(price.amountCents) : "—"}
                    </span>
                    <span className="text-muted text-[11px]">
                      {interval === "monthly" ? "/month" : "/year"}
                    </span>
                  </p>
                  <FeatureList items={planFeatures(plan)} />
                  {samePeriod ? (
                    <button type="button" disabled className={quietAction}>
                      <Check size={14} aria-hidden="true" />
                      Current plan
                    </button>
                  ) : (
                    <button
                      type="button"
                      disabled={busy !== null || (!subscribed && !price)}
                      onClick={() =>
                        subscribed
                          ? openPortal(plan.key)
                          : go(plan.key, () =>
                              startBillingCheckout(organizationId, { plan: plan.key, interval }),
                            )
                      }
                      className={primaryAction}
                    >
                      <CreditCard size={14} aria-hidden="true" />
                      {busy === plan.key
                        ? "Redirecting..."
                        : subscribed
                          ? `Change to ${plan.name}`
                          : price
                            ? `Choose ${plan.name}`
                            : "Not available yet"}
                    </button>
                  )}
                </article>
              );
            })}
            <article aria-label="Enterprise / Managed plan" className={planCard}>
              <h2 className="text-foreground text-[14px] font-semibold">Enterprise / Managed</h2>
              <p className="text-muted min-h-9 pt-1.5 text-[11px] leading-[18px]">
                For larger groups needing a managed rollout and tailored setup.
              </p>
              <p className="text-foreground pt-3 font-[family-name:var(--font-display)] text-[20px] leading-9 font-semibold">
                Contact us
              </p>
              <FeatureList items={managedFeatures} />
              <Link href="/contact" className={cn(primaryAction, "text-background!")}>
                <ArrowRight size={14} aria-hidden="true" />
                Contact sales
              </Link>
            </article>
          </section>

          <div className="grid gap-3 pt-3 lg:grid-cols-2">
            <section className={cn(documentPanel, "p-4")} aria-label="Current subscription">
              <p className={eyebrow}>Current subscription</p>
              <div className="flex items-start justify-between gap-3 pt-3">
                <div>
                  <p className="text-foreground text-[16px] font-semibold">
                    {subscription ? (subscription.planName ?? "Subscription") : "No subscription"}
                  </p>
                  <p className="text-muted pt-0.5 text-[11px] leading-[18px]">
                    {subscription?.interval
                      ? `${intervalLabels[subscription.interval]} billing · `
                      : ""}
                    {workspaceName || "This workspace"}
                  </p>
                  {subscription && (
                    <p className="text-muted text-[11px] leading-[18px]">
                      Status: {statusLabels[subscription.status] ?? subscription.status}
                    </p>
                  )}
                </div>
                <Sparkles size={18} aria-hidden="true" className="text-accent shrink-0" />
              </div>
              <dl className="border-foreground/[0.07] mt-3 grid gap-3 border-t pt-3 sm:grid-cols-2">
                <div>
                  <dt className="text-muted text-[9px] font-semibold tracking-[1.08px] uppercase">
                    {subscription?.cancelAtPeriodEnd ? "Ends on" : "Renewal"}
                  </dt>
                  <dd className="text-foreground pt-1 text-[12px]">
                    {subscription?.currentPeriodEnd
                      ? formatDate(subscription.currentPeriodEnd)
                      : "—"}
                  </dd>
                </div>
                <div className="min-w-0">
                  <dt className="text-muted text-[9px] font-semibold tracking-[1.08px] uppercase">
                    Billing contact
                  </dt>
                  <dd className="text-foreground truncate pt-1 text-[12px]">
                    {overview.billingContact ?? "—"}
                  </dd>
                </div>
              </dl>
              {subscription?.hasPortal && (
                <button
                  type="button"
                  disabled={busy !== null}
                  onClick={() => openPortal("portal")}
                  className={cn(secondaryButton, "mt-4")}
                >
                  {busy === "portal" ? "Opening..." : "Manage billing"}
                </button>
              )}
            </section>
            <section className={cn(documentPanel, "p-4")}>
              <p className={eyebrow}>Need a managed rollout?</p>
              <p className="text-muted pt-3 text-[12px] leading-5">
                Enterprise / Managed covers multiple company workspaces, template configuration,
                onboarding and custom reminder defaults. It goes to a demo enquiry rather than an
                instant checkout.
              </p>
              <Link href="/contact" className={cn(secondaryButton, "mt-4")}>
                <ArrowRight size={14} aria-hidden="true" />
                Request a demo
              </Link>
            </section>
          </div>
        </>
      )}
    </>
  );
}
