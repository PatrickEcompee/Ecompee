"use client";
import { useState, type FormEvent } from "react";
import { inviteTeamMember } from "@/frontend/services/team";

export function InviteStaffForm({ organizationId }: { organizationId: string }) {
  const [email, setEmail] = useState("");
  const [role, setRole] = useState("contractor_reviewer");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setMessage("");
    setBusy(true);
    try {
      const result = await inviteTeamMember(
        organizationId,
        email,
        role as "contractor_admin" | "contractor_reviewer",
      );
      setMessage(result.message);
      setEmail("");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Unable to send invitation.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <form onSubmit={submit} className="mt-6 grid gap-3 text-left">
      <h2 className="text-subheading font-semibold">Invite staff</h2>
      <label className="text-body grid gap-1">
        Email
        <input
          required
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          className="h-10 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3"
        />
      </label>
      <label className="text-body grid gap-1">
        Role
        <select
          value={role}
          onChange={(e) => setRole(e.target.value)}
          className="h-10 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3"
        >
          <option value="contractor_reviewer">Staff / Reviewer</option>
          <option value="contractor_admin">Company Admin</option>
        </select>
      </label>
      <button
        disabled={busy}
        className="text-button rounded-lg bg-[var(--accent)] px-4 py-2 text-[#061626] disabled:opacity-60"
      >
        {busy ? "Sending…" : "Send invitation"}
      </button>
      {message && (
        <p role="status" className="text-body text-[var(--muted)]">
          {message}
        </p>
      )}
    </form>
  );
}
