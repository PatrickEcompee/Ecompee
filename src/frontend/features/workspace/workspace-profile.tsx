"use client";
import { Bell } from "lucide-react";
import { AccountProfile } from "@/frontend/features/account/account-profile";
const panel =
  "rounded-dashboard-card border border-[var(--border)] bg-[var(--surface)] p-dashboard-card";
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
  onNameChange,
}: {
  userName?: string | null;
  userEmail?: string | null;
  workspaceName?: string;
  role: "contractor" | "reviewer" | "subcontractor";
  onNameChange?: (name: string) => void;
}) {
  const name = userName || "Signed-in user";
  const isSubcontractor = role === "subcontractor";
  const roleName = {
    contractor: "Company Admin",
    reviewer: "Staff Reviewer",
    subcontractor: "Subcontractor",
  }[role];
  return (
    <>
      <div className="workspace-page-heading">
        <div>
          <p className="eyebrow">{roleName.toUpperCase()}</p>
          <h1>My Profile</h1>
          <p>Manage your personal details and password. This page belongs to you.</p>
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
      </section>
      <AccountProfile
        roleLabel={roleName}
        initialName={name}
        initialEmail={userEmail}
        onNameChange={onNameChange}
        showMfa={!isSubcontractor}
      />
      {!isSubcontractor && (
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
      )}
    </>
  );
}
