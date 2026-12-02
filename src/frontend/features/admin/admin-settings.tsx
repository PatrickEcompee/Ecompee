"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { adminSettingSections } from "@/shared/constants/admin-settings";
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
  "mb-2 block text-body-small font-semibold tracking-[.12em] text-[var(--muted)] uppercase";
const panel = "rounded-dashboard-card border border-[var(--border)] bg-[#0a1f33]";
const primary = "rounded-xl bg-[#70f000] px-4 py-2 text-body-small font-semibold text-[#061626]";
const secondary = "rounded-xl border border-[var(--border)] bg-[#14283a] px-4 py-2 text-body-small";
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
      <span className={caption}>{title}</span>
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
}: {
  title: string;
  description: string;
}) {
  return (
    <div className="flex items-start justify-between gap-4 border-b border-white/5 px-3 py-4 last:border-0">
      <div>
        <p className="text-body-small">{title}</p>
        <p className="text-metadata mt-1 leading-4 text-[var(--muted)]">{description}</p>
      </div>
      <button
        type="button"
        role="switch"
        aria-label={title}
        aria-checked={false}
        disabled
        className="flex h-[22px] w-10 shrink-0 cursor-not-allowed rounded-full bg-slate-600 p-0.5 opacity-60"
      >
        <span className="h-[18px] w-[18px] rounded-full bg-white" />
      </button>
    </div>
  );
}
function SectionTitle({ title, subtitle }: { title: string; subtitle: string }) {
  return (
    <>
      <h2 className="text-card-title font-semibold">{title}</h2>
      <p className="text-body-small mt-2 text-[var(--muted)]">{subtitle}</p>
    </>
  );
}
export function AdminSettings({ section = "general" }: { section?: string }) {
  const router = useRouter();
  const tab = adminSettingSections.find((item) => item.slug === section)?.label ?? "General";
  return (
    <>
      <div className="mb-5">
        <p className="text-body-small mb-2 font-semibold tracking-[.13em] text-[var(--muted)]">
          PLATFORM ADMINISTRATION
        </p>
        <h1 className="text-dashboard-title">Platform Settings</h1>
        <p className="text-body mt-3 max-w-[670px] leading-6 text-[var(--muted)]">
          Platform-wide defaults for every customer workspace. Each section saves independently,
          with validation before anything is stored.
        </p>
      </div>
      <div className="grid items-stretch gap-3 md:grid-cols-[260px_1fr]">
        <nav aria-label="Platform settings" className={`${panel} p-2`}>
          {tabs.map(([name, Icon], index) => (
            <Link
              key={name}
              href={
                index === 0
                  ? "/admin/settings"
                  : `/admin/settings/${adminSettingSections[index].slug}`
              }
              className={`text-body-small flex w-full items-center gap-3 rounded-xl px-3 py-3 text-left ${tab === name ? "bg-[#10352d] text-white" : "text-[var(--muted)] hover:bg-white/5"}`}
            >
              <Icon size={15} className={tab === name ? "text-[#70f000]" : ""} />
              {name}
            </Link>
          ))}
        </nav>
        <section className={`${panel} p-dashboard-card min-w-0`}>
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
                  <span className={caption}>Supplied logo</span>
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
                subtitle="Reminder schedule and configured requirement templates"
              />
              <div className="mt-4">
                <span className={caption}>Expiry reminder schedule</span>
                <div className="rounded-xl border border-[var(--border)] bg-[#10243a]">
                  {[
                    "60 days before expiry",
                    "30 days before expiry",
                    "15 days before expiry",
                    "On the expiry date",
                  ].map((x) => (
                    <Switch
                      key={x}
                      title={x}
                      description="Email reminder to the workspace and subcontractor contact"
                    />
                  ))}
                </div>
                <p className="text-metadata mt-2 text-[var(--muted)]">
                  Documents marked “No expiry” never create reminders.
                </p>
                <label className="mt-5 block">
                  <span className={caption}>Reminder channel</span>
                  <select className={field} disabled>
                    <option value="">Not configured</option>
                    <option>Email only</option>
                  </select>
                </label>
                <div className="mt-5">
                  <span className={caption}>Default requirement templates</span>
                  <EmptyState
                    title="No templates configured"
                    description="Platform checklist templates will appear here when configured."
                    className="mt-2"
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
              <div className="mt-4 rounded-xl border border-[var(--border)] bg-[#10243a]">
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
              <div className="mt-4">
                <span className={caption}>Allowed file types</span>
                <div className="flex flex-wrap gap-2">
                  {["PDF", "JPG", "PNG", "DOCX"].map((x, i) => (
                    <label
                      key={x}
                      className="text-body-small rounded-full border border-[var(--border)] bg-[#10243a] px-3 py-2"
                    >
                      <input
                        type="checkbox"
                        className="mr-2 accent-[#70f000]"
                        defaultChecked={i < 3}
                        disabled
                      />
                      {x}
                    </label>
                  ))}
                </div>
                <div className="mt-4">
                  <Field title="Maximum file size (MB)" value="10" />
                </div>
                <p className="text-metadata mt-2 text-[var(--muted)]">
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
              <div className="mt-4 rounded-xl border border-[var(--border)] bg-[#10243a]">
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
          {tab !== "Integrations" && (
            <div className="mt-4 flex gap-2">
              <button type="button" disabled title="Settings service is unavailable" className={`${primary} cursor-not-allowed opacity-50`}>
                Save changes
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
