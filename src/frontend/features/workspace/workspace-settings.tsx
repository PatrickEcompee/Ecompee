"use client";
import { Bell, Save, ShieldCheck } from "lucide-react";
const panel =
  "rounded-dashboard-card border border-[var(--border)] bg-[var(--surface)] p-dashboard-card";
const field =
  "h-dashboard-control w-full rounded-xl border border-[var(--border)] bg-[var(--surface-raised)] px-3 text-body-small text-[var(--foreground)]";
const cap = "mb-2 block text-metadata font-semibold tracking-[.12em] text-[var(--muted)] uppercase";
function Toggle({ title }: { title: string }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={false}
      disabled
      className="flex w-full cursor-not-allowed items-center justify-between gap-4 border-b border-[var(--border)]/50 py-4 text-left opacity-60"
    >
      <span>
        <strong className="text-body-small block font-medium">{title}</strong>
        <small className="text-metadata mt-1 block text-[var(--muted)]">
          Reminder settings are not connected.
        </small>
      </span>
      <span
        className="flex h-5 w-10 shrink-0 rounded-full bg-slate-600 p-0.5"
      >
        <span className="h-4 w-4 rounded-full bg-white" />
      </span>
    </button>
  );
}
export function WorkspaceSettings({ workspaceName }: { workspaceName?: string }) {
  // const { resolvedTheme, setTheme } = useTheme();
  // const mounted = useSyncExternalStore(() => () => {}, () => true, () => false);
  return (
    <>
      <div className="workspace-page-heading">
        <div>
          <p className="eyebrow">WORKSPACE CONFIGURATION</p>
          <h1>Settings</h1>
          <p>
            Company profile, reminder defaults and document-control preferences for this contractor
            workspace.
          </p>
        </div>
        <button type="button" disabled title="Settings service is unavailable" className="text-button inline-flex cursor-not-allowed items-center gap-2 rounded-xl bg-[var(--accent)] px-4 py-3 text-[#061626] opacity-50">
          <Save size={15} /> Save changes
        </button>
      </div>
      {/* Theme selection hidden until light mode is ready.
      <section className={panel}>
        <h2 className="text-card-title font-semibold">Appearance</h2>
        <p className="text-body-small mt-2 text-[var(--muted)]">
          Choose how ECOMPEE looks on this device.
        </p>
        <div className="mt-3 grid gap-2 sm:grid-cols-2">
          {[
            ["dark", "Dark", Moon],
            ["light", "Light", Sun],
          ].map(([mode, title, Icon]) => {
            const I = Icon as typeof Moon;
            return (
              <button
                key={mode as string}
                type="button"
                onClick={() => setTheme(mode as string)}
                className={`flex items-center gap-3 rounded-xl border p-3 text-left ${mounted && resolvedTheme === mode ? "border-[#275c18] bg-green-950/40" : "border-[var(--border)] bg-[var(--surface-raised)]"}`}
              >
                <span className="rounded-full bg-[var(--accent)] p-2 text-[#061626]">
                  <I size={15} />
                </span>
                <span>
                  <strong className="text-body-small block">{title as string}</strong>
                  <small className="text-metadata text-[var(--muted)]">
                    Use {title as string} appearance
                  </small>
                </span>
              </button>
            );
          })}
        </div>
      </section>
      */}
      <div className="mt-4 grid gap-3 lg:grid-cols-2">
        <section className={panel}>
          <h2 className="text-card-title font-semibold">Company profile</h2>
          <p className="text-body-small mt-2 text-[var(--muted)]">
            Shown across the workspace and on secure upload pages
          </p>
          <div className="mt-4 space-y-4">
            {[
              ["Company name", workspaceName || ""],
              ["Workspace label", workspaceName || ""],
              ["Compliance contact email", ""],
            ].map(([title, value]) => (
              <label key={title} className="block">
                <span className={cap}>{title}</span>
                <input className={field} defaultValue={value} disabled />
              </label>
            ))}
            <label>
              <span className={cap}>Default subscription plan</span>
              <select className={field} defaultValue="" disabled>
                <option value="">Not configured</option>
                <option>Professional</option>
                <option>Starter</option>
                <option>Enterprise</option>
              </select>
            </label>
          </div>
        </section>
        <div className="space-y-3">
          <section className={panel}>
            <h2 className="text-card-title font-semibold">Expiry reminder defaults</h2>
            <p className="text-body-small mt-2 text-[var(--muted)]">
              Scheduled before expiry for dated documents only
            </p>
            {[
              "60 days before expiry",
              "30 days before expiry",
              "15 days before expiry",
              "On the expiry date",
            ].map((x) => (
              <Toggle key={x} title={x} />
            ))}
          </section>
          <section className={panel}>
            <h2 className="text-card-title font-semibold">Review policy</h2>
            <p className="text-body-small mt-2 text-[var(--muted)]">Human decisions only</p>
            {[
              "Uploads remain Awaiting Review until a reviewer makes a decision.",
              "Rejections require a reason.",
              "Replacements return for another human decision.",
            ].map((x) => (
              <p key={x} className="text-metadata mt-3 leading-5 text-[var(--muted)]">
                <Bell size={13} className="mr-2 inline text-[var(--accent)]" />
                {x}
              </p>
            ))}
          </section>
        </div>
      </div>
      <p className="text-metadata mt-4 rounded-xl border border-[var(--border)] p-4 text-[var(--muted)]">
        <ShieldCheck size={14} className="mr-2 inline" />
        Workspace settings are unavailable until the settings service is connected. ECOMPEE does not certify legal compliance.
      </p>
    </>
  );
}
