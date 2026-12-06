"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { ApiClientError } from "@/frontend/lib/api-client";
import {
  getPlatformSettings,
  saveReminderSettings,
  saveUploadSettings,
  type PlatformSettings,
} from "@/frontend/services/platform-settings";
import { adminSettingSections } from "@/shared/constants/admin-settings";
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
  const editable = tab === "Uploads" || tab === "Documents & reminders";
  const [settings, setSettings] = useState<PlatformSettings | null>(null);
  const [loadFailed, setLoadFailed] = useState(false);
  const [uploadDraft, setUploadDraft] = useState<UploadDraft | null>(null);
  const [stagesDraft, setStagesDraft] = useState<number[] | null>(null);
  const [formError, setFormError] = useState({ tab: "", message: "" });
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!editable || settings) return;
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
  }, [editable, settings]);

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
          error instanceof ApiClientError ? error.message : "Settings could not be saved. Try again.",
      });
    } finally {
      setSaving(false);
    }
  }

  const canSave = editable && Boolean(settings) && !saving;
  const loadNotice =
    editable && !settings ? (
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
                subtitle="Configured plan names, prices, seats and subcontractor limits."
              />
              <EmptyState
                className="mt-4"
                title="No plan settings configured"
                description="Plan configuration will appear here when platform settings are connected."
              />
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
          {tab !== "Integrations" && (
            <div className={`${tab === "Uploads" ? "mt-3.5" : "mt-4"} flex gap-2`}>
              <button
                type="button"
                disabled={!canSave}
                onClick={editable ? save : undefined}
                title={editable ? undefined : "Settings service is unavailable"}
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
