"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { ApiClientError } from "@/frontend/lib/api-client";
import {
  getPlanPricing,
  getPlatformSettings,
  savePlanPricing,
  saveReminderSettings,
  saveUploadSettings,
  type PlanPricing,
  type PlatformSettings,
} from "@/frontend/services/platform-settings";
import { adminSettingSections } from "@/shared/constants/admin-settings";
import {
  billingIntervals,
  formatPrice,
  type BillingInterval,
  type PlanKey,
} from "@/shared/constants/plans";
import { planPricingInputSchema } from "@/shared/validations/billing";
import { reminderStageLabels, reminderStageOptions } from "@/shared/constants/reminders";
import {
  uploadSizeLimitsMb,
  uploadTypeLabels,
  uploadTypeOptions,
} from "@/shared/constants/uploads";
import {
  reminderSettingsInputSchema,
  uploadSettingsInputSchema,
} from "@/shared/validations/platform-settings";
import {
  Bell,
  Building2,
  CalendarClock,
  CreditCard,
  LockKeyhole,
  Pencil,
  Plug,
  UploadCloud,
} from "lucide-react";
import { EmptyState } from "@/frontend/components/shared/empty-state";

const tabs = [
  ["General", Building2],
  ["Documents & reminders", CalendarClock],
  ["Notifications & email", Bell],
  ["Uploads", UploadCloud],
  ["Plans & limits", CreditCard],
  ["Security & authentication", LockKeyhole],
  ["Integrations", Plug],
] as const;
const field =
  "h-dashboard-control w-full rounded-xl border border-[var(--border)] bg-[#14283a] px-3.5 text-input outline-none focus:border-[var(--accent)]";
const caption =
  "block text-[11px] leading-[16.5px] font-semibold tracking-[1.54px] text-[var(--muted)] uppercase";
const panel =
  "rounded-2xl border border-white/[.07] bg-[var(--surface)] shadow-[0_12px_15px_rgba(0,0,0,0.16),inset_0_1px_0_rgba(255,255,255,0.03)]";
const primary =
  "inline-flex h-8 items-center justify-center rounded-xl bg-[#70f000] px-3 text-[12px] leading-4 font-semibold text-[#061626] shadow-[0_0_0_1px_rgba(112,240,0,0.25)]";
const secondary =
  "inline-flex h-8 items-center justify-center rounded-xl border border-white/10 bg-white/[.06] px-3 text-[12px] leading-4 font-semibold text-white";
const softBox = "rounded-xl border border-white/[.06] bg-white/[.02]";
const control =
  "w-full rounded-xl border border-white/10 bg-white/[.04] text-white outline-none focus:border-[#70f000]";
function Field({
  title,
  value,
  placeholder,
}: {
  title: string;
  value?: string;
  placeholder?: string;
}) {
  return (
    <label className="block">
      <span className={`${caption} mb-1.5`}>{title}</span>
      <input
        key={`${title}-${value}`}
        className={field}
        defaultValue={value}
        placeholder={placeholder}
        disabled
      />
    </label>
  );
}
function Switch({
  title,
  description,
  checked = false,
  onChange,
}: {
  title: string;
  description: string;
  checked?: boolean;
  onChange?: (checked: boolean) => void;
}) {
  return (
    <div className="flex items-start justify-between gap-4 border-b border-white/5 py-3 last:border-0">
      <div>
        <p className="text-[11px] leading-[16.5px] font-medium text-white">{title}</p>
        <p className="pt-0.5 text-[10px] leading-[16.25px] text-[var(--muted)]">{description}</p>
      </div>
      <button
        type="button"
        role="switch"
        aria-label={title}
        aria-checked={checked}
        disabled={!onChange}
        onClick={() => onChange?.(!checked)}
        className={`mt-0.5 flex h-[22px] w-10 shrink-0 rounded-full py-0.5 ${checked ? "justify-end bg-[#70f000] pr-px" : "bg-slate-600 pl-0.5"} ${onChange ? "cursor-pointer" : "cursor-not-allowed opacity-60"}`}
      >
        <span className="h-[18px] w-[18px] rounded-full bg-white" />
      </button>
    </div>
  );
}
type UploadDraft = { allowedTypes: string[]; maxFileSizeMb: string };
const toUploadDraft = (settings: PlatformSettings): UploadDraft => ({
  allowedTypes: [...settings.uploads.allowedTypes],
  maxFileSizeMb: String(settings.uploads.maxFileSizeMb),
});
type PriceDraft = Record<PlanKey, Record<BillingInterval, string>>;
const toPriceDraft = (pricing: PlanPricing) =>
  Object.fromEntries(
    pricing.plans.map((plan) => [
      plan.key,
      Object.fromEntries(
        billingIntervals.map((interval) => {
          const cents = plan.prices[interval];
          return [interval, cents === null ? "" : String(cents / 100)];
        }),
      ),
    ]),
  ) as PriceDraft;
const planLimitItems = [
  ["subcontractors", "Subcontractors"],
  ["workers", "Workers"],
  ["staff", "Staff"],
] as const;
function SectionTitle({ title, subtitle }: { title: string; subtitle: string }) {
  return (
    <>
      <h2 className="font-display text-[15px] leading-[22.5px] font-semibold tracking-[-0.375px] text-white">
        {title}
      </h2>
      <p className="mb-3 pt-0.5 text-[12px] leading-[19.5px] text-[var(--muted)]">{subtitle}</p>
    </>
  );
}
export function AdminSettings({ section = "general" }: { section?: string }) {
  const router = useRouter();
  const tab = adminSettingSections.find((item) => item.slug === section)?.label ?? "General";
  const plansTab = tab === "Plans & limits";
  const settingsTab = tab === "Uploads" || tab === "Documents & reminders";
  const editable = settingsTab || plansTab;
  const [pricing, setPricing] = useState<PlanPricing | null>(null);
  const [priceDraft, setPriceDraft] = useState<PriceDraft | null>(null);
  const [pricingFailed, setPricingFailed] = useState(false);
  const [editingPlan, setEditingPlan] = useState<PlanKey | null>(null);
  const [settings, setSettings] = useState<PlatformSettings | null>(null);
  const [loadFailed, setLoadFailed] = useState(false);
  const [uploadDraft, setUploadDraft] = useState<UploadDraft | null>(null);
  const [stagesDraft, setStagesDraft] = useState<number[] | null>(null);
  const [formError, setFormError] = useState({ tab: "", message: "" });
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!settingsTab || settings) return;
    let active = true;
    getPlatformSettings()
      .then((loaded) => {
        if (!active) return;
        setSettings(loaded);
        setUploadDraft(toUploadDraft(loaded));
        setStagesDraft([...loaded.reminders.stages]);
      })
      .catch(() => {
        if (active) setLoadFailed(true);
      });
    return () => {
      active = false;
    };
  }, [settingsTab, settings]);

  useEffect(() => {
    if (!plansTab || pricing) return;
    let active = true;
    getPlanPricing()
      .then((loaded) => {
        if (!active) return;
        setPricing(loaded);
        setPriceDraft(toPriceDraft(loaded));
      })
      .catch(() => {
        if (active) setPricingFailed(true);
      });
    return () => {
      active = false;
    };
  }, [plansTab, pricing]);

  function editPrices(plan: PlanKey | null) {
    setFormError({ tab, message: "" });
    if (pricing) setPriceDraft(toPriceDraft(pricing));
    setEditingPlan(plan);
  }

  async function savePrices(plan: PlanKey) {
    setFormError({ tab, message: "" });
    const parsed = planPricingInputSchema.safeParse({
      prices: billingIntervals
        .filter((interval) => priceDraft?.[plan][interval].trim())
        .map((interval) => ({ plan, interval, amount: Number(priceDraft?.[plan][interval]) })),
    });
    if (!parsed.success) {
      setFormError({ tab, message: parsed.error.issues[0]?.message ?? "Check the prices." });
      return;
    }
    setSaving(true);
    try {
      const saved = await savePlanPricing(parsed.data);
      setPricing(saved);
      setPriceDraft(toPriceDraft(saved));
      setEditingPlan(null);
      if (saved.portalSynced) toast.success("Plan prices saved.");
      else toast.warning("Prices saved, but the billing portal could not be updated. Save again.");
    } catch (error) {
      setFormError({
        tab,
        message:
          error instanceof ApiClientError ? error.message : "Prices could not be saved. Try again.",
      });
    } finally {
      setSaving(false);
    }
  }

  function applySaved(saved: PlatformSettings) {
    setSettings(saved);
    setUploadDraft(toUploadDraft(saved));
    setStagesDraft([...saved.reminders.stages]);
  }

  async function save() {
    setFormError({ tab, message: "" });
    const parsed =
      tab === "Uploads"
        ? uploadSettingsInputSchema.safeParse(uploadDraft)
        : reminderSettingsInputSchema.safeParse({ stages: stagesDraft });
    if (!parsed.success) {
      setFormError({ tab, message: parsed.error.issues[0]?.message ?? "Check the settings." });
      return;
    }
    setSaving(true);
    try {
      applySaved(
        tab === "Uploads"
          ? await saveUploadSettings(uploadSettingsInputSchema.parse(uploadDraft))
          : await saveReminderSettings(reminderSettingsInputSchema.parse({ stages: stagesDraft })),
      );
      toast.success(tab === "Uploads" ? "Upload settings saved." : "Reminder settings saved.");
    } catch (error) {
      setFormError({
        tab,
        message:
          error instanceof ApiClientError
            ? error.message
            : "Settings could not be saved. Try again.",
      });
    } finally {
      setSaving(false);
    }
  }

  const canSave = settingsTab && Boolean(settings) && !saving;
  const loadNotice =
    settingsTab && !settings ? (
      <p className="text-metadata mt-4 text-[var(--muted)]" role="status">
        {loadFailed ? "Settings could not be loaded. Refresh to try again." : "Loading settings…"}
      </p>
    ) : null;
  return (
    <>
      <div className="mb-4">
        <p className="text-[11px] leading-[16.5px] font-semibold tracking-[1.54px] text-[var(--muted)] uppercase">
          Platform administration
        </p>
        <h1 className="font-display pt-2 text-[30px] leading-[37.5px] font-semibold tracking-[-0.75px] text-white">
          Platform Settings
        </h1>
        <p className="max-w-[672px] pt-1.5 text-[14px] leading-[22.75px] text-[var(--muted)]">
          Platform-wide defaults for every customer workspace. Each section saves independently,
          with validation before anything is stored.
        </p>
      </div>
      <div className="grid items-stretch gap-3 md:grid-cols-[260px_1fr]">
        <nav aria-label="Platform settings" className={`${panel} flex flex-col gap-1 p-2`}>
          {tabs.map(([name, Icon], index) => (
            <Link
              key={name}
              href={
                index === 0
                  ? "/admin/settings"
                  : `/admin/settings/${adminSettingSections[index].slug}`
              }
              className={`flex h-10 w-full items-center gap-2.5 rounded-xl px-3 text-left text-[11px] leading-[16.5px] font-medium ${tab === name ? "bg-[#70f000]/10 text-white" : "text-white/60 hover:bg-white/5"}`}
            >
              <Icon size={16} className={tab === name ? "text-[#70f000]" : ""} />
              {name}
            </Link>
          ))}
        </nav>
        <section className={`${panel} min-w-0 px-5 pt-5 pb-5`}>
          {tab === "General" && (
            <>
              <SectionTitle
                title="Platform details"
                subtitle="The name and contact address shown across the platform and in emails"
              />
              <div className="mt-4 space-y-4">
                <Field title="Platform name" value="ECOMPEE" />
                <div>
                  <Field title="Support email" placeholder="Not configured" />
                  <p className="text-metadata mt-2 text-[var(--muted)]">
                    Shown on platform emails and used as the reply address for customer enquiries.
                  </p>
                </div>
                <div>
                  <span className={`${caption} mb-1.5`}>Supplied logo</span>
                  <div className="rounded-xl border border-[var(--border)] bg-[#10243a] p-3">
                    <Image
                      src="/branding/ecompee-logo.png"
                      width={1700}
                      height={400}
                      alt="ECOMPEE"
                      className="w-[132px] rounded-lg bg-[#031426] p-1"
                    />
                  </div>
                  <p className="text-metadata mt-2 text-[var(--muted)]">
                    The supplied ECOMPEE logo is used everywhere. Replacing it requires a new logo
                    asset.
                  </p>
                </div>
              </div>
            </>
          )}
          {tab === "Documents & reminders" && (
            <>
              <SectionTitle
                title="Documents & reminders"
                subtitle="Reminder schedule and the requirement templates new workspaces start with"
              />
              {loadNotice}
              <div>
                <span className={`${caption} mb-1`}>Expiry reminder schedule</span>
                <div className={`${softBox} px-3`}>
                  {reminderStageOptions.map((stage) => (
                    <Switch
                      key={stage}
                      title={reminderStageLabels[stage]}
                      description={
                        stage === 0
                          ? "Final reminder when the document expires"
                          : "Email reminder to the workspace admins"
                      }
                      checked={stagesDraft?.includes(stage) ?? false}
                      onChange={
                        stagesDraft && !saving
                          ? (on) =>
                              setStagesDraft((current) =>
                                on
                                  ? [...(current ?? []), stage]
                                  : (current ?? []).filter((item) => item !== stage),
                              )
                          : undefined
                      }
                    />
                  ))}
                </div>
                <p className="pt-1.5 text-[9px] leading-[13.5px] text-[var(--muted)]">
                  Documents marked “No expiry” never create reminders.
                </p>
                <label className="mt-4 block">
                  <span className={`${caption} mb-1.5`}>Reminder channel</span>
                  <select className={`${control} h-9 px-4 text-[11px]`} value="email" disabled>
                    <option value="email">Email only</option>
                  </select>
                </label>
                <div className="mt-4">
                  <span className={`${caption} mb-1.5`}>Default requirement templates</span>
                  <EmptyState
                    title="No templates configured"
                    description="Platform checklist templates will appear here when configured."
                    className="mt-0"
                  />
                </div>
              </div>
            </>
          )}
          {tab === "Notifications & email" && (
            <>
              <SectionTitle
                title="Notifications & email"
                subtitle="How ECOMPEE addresses and sends its default notifications"
              />
              <div className="mt-4 grid gap-3 sm:grid-cols-2">
                <Field title="Sender name" placeholder="Not configured" />
                <Field title="Reply-to address" placeholder="Not configured" />
              </div>
              <div className="mt-4 rounded-xl border border-[var(--border)] bg-[#10243a] px-3">
                <Switch
                  title="Tell reviewers when evidence is uploaded"
                  description="Sends a notification when a submission enters the review queue."
                />
                <Switch
                  title="Tell subcontractors when evidence is rejected"
                  description="Includes the reviewer's reason so the replacement can be corrected."
                />
                <Switch
                  title="Weekly compliance digest"
                  description="A Monday summary of expiries, gaps and outstanding reviews per workspace."
                />
              </div>
              <p className="text-metadata mt-3 rounded-xl border border-[var(--border)] bg-[#10243a] p-3 leading-4 text-[var(--muted)]">
                Delivery depends on the email service configured for this app. Notifications are not
                configured here.
              </p>
            </>
          )}
          {tab === "Uploads" && (
            <>
              <SectionTitle
                title="File uploads"
                subtitle="Accepted evidence formats and the maximum size for a single upload"
              />
              {loadNotice}
              <div>
                <span className={`${caption} mb-1.5`}>Allowed file types</span>
                <div className="flex flex-wrap gap-2">
                  {uploadTypeOptions.map((type) => (
                    <label
                      key={type}
                      className={`${softBox} flex h-[34px] items-center gap-2 rounded-2xl px-3 text-[11px] leading-[16.5px] text-white/80`}
                    >
                      <input
                        type="checkbox"
                        className="size-[13px] accent-[#70f000]"
                        checked={uploadDraft?.allowedTypes.includes(type) ?? false}
                        disabled={!uploadDraft || saving}
                        onChange={(event) =>
                          setUploadDraft(
                            (current) =>
                              current && {
                                ...current,
                                allowedTypes: event.target.checked
                                  ? [...current.allowedTypes, type]
                                  : current.allowedTypes.filter((item) => item !== type),
                              },
                          )
                        }
                      />
                      {uploadTypeLabels[type]}
                    </label>
                  ))}
                </div>
                <label className="mt-3.5 block">
                  <span className={`${caption} mb-1.5`}>Maximum file size (MB)</span>
                  <input
                    className={`${control} h-[41px] px-3.5 py-2.5 text-[14px] leading-5`}
                    type="number"
                    inputMode="numeric"
                    min={uploadSizeLimitsMb.min}
                    max={uploadSizeLimitsMb.max}
                    step={1}
                    value={uploadDraft?.maxFileSizeMb ?? ""}
                    disabled={!uploadDraft || saving}
                    onChange={(event) =>
                      setUploadDraft(
                        (current) => current && { ...current, maxFileSizeMb: event.target.value },
                      )
                    }
                  />
                </label>
                <p className="pt-1 text-[9px] leading-[14.625px] text-[var(--muted)]">
                  Applies to each file uploaded through a secure request link.
                </p>
              </div>
            </>
          )}
          {tab === "Plans & limits" && (
            <>
              <SectionTitle
                title="Plans & limits"
                subtitle="Monthly and annual prices in euro for each plan. Plan limits are fixed."
              />
              {!pricing && (
                <p className="text-metadata mt-4 text-[var(--muted)]" role="status">
                  {pricingFailed
                    ? "Plans could not be loaded. Refresh to try again."
                    : "Loading plans…"}
                </p>
              )}
              <div className="mt-1 grid gap-4 xl:grid-cols-2">
                {pricing?.plans.map((plan) => {
                  const isEditing = editingPlan === plan.key;
                  const { monthly, annual } = plan.prices;
                  const hasPrice = monthly !== null || annual !== null;
                  const saving12 =
                    monthly !== null && annual !== null && annual < monthly * 12
                      ? Math.round((1 - annual / (monthly * 12)) * 100)
                      : 0;
                  return (
                    <form
                      key={plan.key}
                      aria-label={`${plan.name} plan`}
                      className={`relative flex flex-col overflow-hidden rounded-2xl border bg-gradient-to-b from-white/[.05] to-white/[.01] p-5 shadow-[0_12px_24px_rgba(0,0,0,0.2)] transition-colors ${isEditing ? "border-[#70f000]/60" : "border-white/[.08] hover:border-[#70f000]/35"}`}
                      noValidate
                      onSubmit={(event) => {
                        event.preventDefault();
                        if (isEditing) void savePrices(plan.key);
                      }}
                    >
                      <span
                        aria-hidden
                        className="absolute inset-x-0 top-0 h-0.5 bg-gradient-to-r from-[#70f000] via-[#70f000]/40 to-transparent"
                      />
                      <div className="flex items-center justify-between gap-3">
                        <h3 className="font-display text-[17px] font-semibold text-white">
                          {plan.name}
                        </h3>
                        <span
                          className={`rounded-full px-2.5 py-1 text-[10px] font-semibold ${hasPrice ? "bg-[#70f000]/10 text-[#70f000]" : "bg-amber-400/10 text-amber-400"}`}
                        >
                          {hasPrice ? "Active" : "Price needed"}
                        </span>
                      </div>

                      {isEditing ? (
                        <div className="mt-4 space-y-3">
                          {billingIntervals.map((interval) => (
                            <label key={interval} className="block">
                              <span className={`${caption} mb-1.5`}>
                                {interval === "monthly" ? "Monthly price" : "Annual price"}
                              </span>
                              <span className="relative block">
                                <span
                                  aria-hidden
                                  className="absolute top-1/2 left-3.5 -translate-y-1/2 text-[14px] text-[var(--muted)]"
                                >
                                  €
                                </span>
                                <input
                                  className={`${control} h-[41px] pr-3.5 pl-8 text-[14px] leading-5`}
                                  type="number"
                                  inputMode="decimal"
                                  min={1}
                                  step="0.01"
                                  placeholder="0.00"
                                  value={priceDraft?.[plan.key][interval] ?? ""}
                                  disabled={saving}
                                  onChange={(event) =>
                                    setPriceDraft(
                                      (current) =>
                                        current && {
                                          ...current,
                                          [plan.key]: {
                                            ...current[plan.key],
                                            [interval]: event.target.value,
                                          },
                                        },
                                    )
                                  }
                                />
                              </span>
                            </label>
                          ))}
                        </div>
                      ) : (
                        <>
                          <p className="mt-5 flex flex-wrap items-baseline gap-x-1.5">
                            <span className="font-display text-[34px] leading-10 font-semibold tracking-[-1px] text-white">
                              {monthly === null ? "—" : formatPrice(monthly)}
                            </span>
                            <span className="text-[12px] text-[var(--muted)]">/ month</span>
                          </p>
                          <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-white/[.06] bg-white/[.03] px-3 py-2.5">
                            <p className="text-[12px] text-[var(--muted)]">
                              <span className="font-semibold text-white">
                                {annual === null ? "—" : formatPrice(annual)}
                              </span>{" "}
                              / year
                            </p>
                            {saving12 > 0 && (
                              <span className="rounded-full bg-[#70f000] px-2 py-0.5 text-[10px] font-semibold text-[#061626]">
                                Save {saving12}%
                              </span>
                            )}
                          </div>
                        </>
                      )}

                      <dl className="mt-4">
                        {planLimitItems.map(([key, label]) => (
                          <div
                            key={key}
                            className="flex items-center justify-between border-b border-white/[.06] py-2.5 last:border-0"
                          >
                            <dt className="text-[14px] leading-5 text-[var(--muted)]">{label}</dt>
                            <dd className="text-[15px] leading-5 font-semibold text-white">
                              {plan.limits[key]}
                            </dd>
                          </div>
                        ))}
                      </dl>

                      <div className="mt-auto flex gap-2 pt-4">
                        {isEditing ? (
                          <>
                            <button
                              key="save"
                              type="submit"
                              disabled={saving}
                              className={`${primary} h-9 flex-1 ${saving ? "cursor-not-allowed opacity-50" : ""}`}
                            >
                              {saving ? "Saving…" : "Save price"}
                            </button>
                            <button
                              key="cancel"
                              type="button"
                              disabled={saving}
                              className={`${secondary} h-9`}
                              onClick={() => editPrices(null)}
                            >
                              Cancel
                            </button>
                          </>
                        ) : (
                          <button
                            key="edit"
                            type="button"
                            disabled={!pricing.stripeReady || saving}
                            className={`${hasPrice ? secondary : primary} h-9 flex-1 gap-1.5 disabled:cursor-not-allowed disabled:opacity-50`}
                            onClick={() => editPrices(plan.key)}
                          >
                            <Pencil size={13} aria-hidden />
                            {hasPrice ? "Edit price" : "Add price"}
                          </button>
                        )}
                      </div>
                    </form>
                  );
                })}
              </div>
              {pricing && (
                <p className="text-metadata pt-2 text-[var(--muted)]">
                  {pricing.stripeReady
                    ? "A new price applies to new subscribers. Existing subscribers keep their current price."
                    : "Stripe is not configured yet, so prices cannot be saved."}
                </p>
              )}
            </>
          )}
          {tab === "Security & authentication" && (
            <>
              <SectionTitle
                title="Security & authentication"
                subtitle="Password rules, session length and two-factor preference for app users"
              />
              <div className="mt-4 grid gap-3 sm:grid-cols-2">
                <Field title="Minimum password length" placeholder="—" />
                <Field title="Session timeout (minutes)" placeholder="—" />
              </div>
              <div className="mt-4 rounded-xl border border-[var(--border)] bg-[#10243a] px-3">
                <Switch
                  title="Require two-factor authentication for app users"
                  description="Two-factor authentication has not been configured or enabled."
                />
              </div>
              <div className="text-body-small mt-3 rounded-xl border border-[var(--border)] bg-[#10243a] p-3">
                <strong>Authentication provider</strong>
                <p className="text-metadata mt-1 leading-4 text-[var(--muted)]">
                  Sign-in uses the platform&apos;s configured authentication. Security settings are
                  not connected here.
                </p>
              </div>
            </>
          )}
          {tab === "Integrations" && (
            <>
              <SectionTitle
                title="Integrations"
                subtitle="Connection status for the services the platform depends on"
              />
              <div className="mt-4 space-y-2">
                {[
                  [
                    "Transactional email",
                    "Sends secure request links, expiry reminders and review notifications.",
                  ],
                  ["Payments", "Takes subscription payments for customer organisations."],
                  ["Evidence storage", "Stores uploaded documents against the right workspace."],
                ].map(([name, description]) => (
                  <div key={name} className="rounded-xl border border-[var(--border)] bg-[#10243a]">
                    <div className="flex items-center gap-3 p-3">
                      <span className="rounded-full bg-[#1b3043] p-2 text-[var(--muted)]">
                        <Plug size={15} />
                      </span>
                      <div className="flex-1">
                        <strong className="text-body-small">{name}</strong>
                        <p className="text-metadata mt-1 text-[var(--muted)]">{description}</p>
                      </div>
                      <span className="text-metadata text-amber-400">Status unavailable</span>
                    </div>
                    <p className="text-metadata border-t border-[var(--border)] px-3 py-2 text-[var(--muted)]">
                      Configuration unavailable
                    </p>
                  </div>
                ))}
              </div>
            </>
          )}
          {editable && formError.tab === tab && formError.message && (
            <p className="text-body-small mt-4 text-red-400" role="alert">
              {formError.message}
            </p>
          )}
          {tab !== "Integrations" && !plansTab && (
            <div className={`${tab === "Uploads" ? "mt-3.5" : "mt-4"} flex gap-2`}>
              <button
                type="button"
                disabled={!canSave}
                onClick={settingsTab ? save : undefined}
                title={settingsTab ? undefined : "Settings service is unavailable"}
                className={`${primary} ${canSave ? "" : "cursor-not-allowed opacity-50"}`}
              >
                {saving ? "Saving…" : "Save changes"}
              </button>
              <button
                type="button"
                className={secondary}
                onClick={() => router.push("/admin/settings")}
              >
                Cancel
              </button>
            </div>
          )}
        </section>
      </div>
    </>
  );
}
