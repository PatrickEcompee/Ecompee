"use client";
import Link from "next/link";
import { Bell, KeyRound, UserCircle } from "lucide-react";
const panel =
  "rounded-dashboard-card border border-[var(--border)] bg-[var(--surface)] p-dashboard-card";
const field =
  "h-dashboard-control w-full rounded-xl border border-[var(--border)] bg-[var(--surface-raised)] px-3 text-body-small text-[var(--foreground)]";
const caption =
  "mb-2 block text-metadata font-semibold tracking-[.12em] text-[var(--muted)] uppercase";
function Toggle({
  title,
  description,
}: {
  title: string;
  description: string;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={false}
      disabled
      className="flex w-full cursor-not-allowed justify-between gap-4 border-b border-[var(--border)]/50 py-4 text-left opacity-60 last:border-0"
    >
      <span>
        <strong className="text-body-small block font-medium">{title}</strong>
        <small className="text-metadata mt-1 block text-[var(--muted)]">{description}</small>
      </span>
      <span
        className="flex h-5 w-10 shrink-0 rounded-full bg-slate-600 p-0.5"
      >
        <span className="h-4 w-4 rounded-full bg-white" />
      </span>
    </button>
  );
}
export function WorkspaceProfile({
  userName,
  userEmail,
  workspaceName,
  role,
}: {
  userName?: string | null;
  userEmail?: string | null;
  workspaceName?: string;
  role: "contractor" | "reviewer";
}) {
  const name = userName || "Signed-in user";
  const roleName = role === "contractor" ? "Company Admin" : "Staff Reviewer";
  return (
    <>
      <div className="workspace-page-heading">
        <div>
          <p className="eyebrow">{roleName.toUpperCase()}</p>
          <h1>My Profile</h1>
          <p>
            Your details, password, notification preferences and appearance. This page belongs to
            you, not to the workspace.
          </p>
        </div>
      </div>
      <section className={`${panel} mb-4 flex items-center gap-3`}>
        <span className="text-button flex h-12 w-12 items-center justify-center rounded-full bg-[var(--accent)] text-[#061626]">
          {name.slice(0, 2).toUpperCase()}
        </span>
        <div>
          <strong className="text-body-small block">{name}</strong>
          <small className="text-metadata block text-[var(--muted)]">{userEmail || ""}</small>
          <small className="text-metadata text-[var(--accent)]">
            {roleName} · {workspaceName || "Workspace"}
          </small>
        </div>
        <span className="text-metadata ml-auto rounded-full bg-amber-950/40 px-3 py-1 text-amber-400">
          Not connected
        </span>
      </section>
      <div className="grid gap-3 lg:grid-cols-2">
        <section className={panel}>
          <div className="flex justify-between">
            <h2 className="text-card-title font-semibold">Your details</h2>
            <UserCircle size={16} className="text-[var(--muted)]" />
          </div>
          <p className="text-body-small mt-2 text-[var(--muted)]">
            Name and contact information used across the workspace
          </p>
          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            <label>
              <span className={caption}>Full name</span>
            <input className={field} defaultValue={name} disabled />
            </label>
            <label>
              <span className={caption}>Job title</span>
            <input className={field} defaultValue={roleName} disabled />
            </label>
            <label>
              <span className={caption}>Contact number</span>
            <input className={field} placeholder="Contact number" disabled />
            </label>
            <label>
              <span className={caption}>Sign-in email</span>
              <input className={field} value={userEmail || ""} readOnly />
            </label>
          </div>
          <div className="mt-4 flex gap-2">
            <button
              type="button"
              disabled
              title="Profile service is unavailable"
              className="text-body-small cursor-not-allowed rounded-xl bg-[var(--accent)] px-4 py-2 font-semibold text-[#061626] opacity-50"
            >
              Save changes
            </button>
            <button
              type="button"
              disabled
              className="text-body-small cursor-not-allowed rounded-xl border border-[var(--border)] bg-[var(--surface-raised)] px-4 py-2 opacity-50"
            >
              Cancel
            </button>
          </div>
        </section>
        <section className={panel}>
          <div className="flex justify-between">
            <h2 className="text-card-title font-semibold">Password</h2>
            <KeyRound size={16} className="text-[var(--muted)]" />
          </div>
          <p className="text-body-small mt-2 text-[var(--muted)]">
            Change the password you use to sign in
          </p>
          <p className="text-body-small mt-4 text-[var(--muted)]">
            Password changes are not connected on this screen.
          </p>
          <Link
            href="/forgot-password"
            className="text-body-small mt-5 inline-block rounded-xl border border-[var(--border)] bg-[var(--surface-raised)] px-4 py-2"
          >
            Reset password
          </Link>
        </section>
      </div>
      <section className={`${panel} mt-4`}>
        <div className="flex justify-between">
          <h2 className="text-card-title font-semibold">Notifications</h2>
          <Bell size={16} className="text-[var(--muted)]" />
        </div>
        <p className="text-body-small mt-2 text-[var(--muted)]">
          Notification preferences are not connected.
        </p>
        <Toggle title="Review updates" description="When evidence is accepted or rejected." />
        <Toggle
          title="Expiry reminders"
          description="60, 30 and 15 days before a dated document expires."
        />
        <Toggle
          title="Weekly digest"
          description="A weekly summary of upcoming expiries and outstanding reviews."
        />
      </section>
    </>
  );
}
