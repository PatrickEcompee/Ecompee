"use client";
import Link from "next/link";
import { useState, type FormEvent } from "react";
import { postAuth } from "@/frontend/services/auth";

export function AcceptInvitation() {
  const [existing, setExisting] = useState(false);
  const [name, setName] = useState("");
  const [password, setPassword] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setMessage("");
    try {
      const token = new URLSearchParams(window.location.search).get("token");
      const result = await postAuth<{ data?: { message?: string }; error?: { message?: string } }>(
        "accept-invitation",
        {
          token,
          name: existing ? "" : name,
          password: existing ? "" : password,
        },
      );
      setMessage(
        result.ok
          ? (result.payload?.data?.message ?? "Invitation accepted.")
          : (result.payload?.error?.message ?? "Unable to accept invitation."),
      );
      if (result.ok) {
        setPassword("");
        window.history.replaceState(null, "", "/invite");
      }
    } catch {
      setMessage("Unable to accept invitation. Please try again.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <main className="flex min-h-[100svh] items-center justify-center px-5 py-12">
      <section className="grid w-full max-w-md gap-4 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-7">
        <h1 className="text-page-title font-semibold">Accept invitation</h1>
        <p className="text-body text-[var(--muted)]">
          Existing users must sign in with the invited email first, then reopen this link.
        </p>
        <form onSubmit={submit} className="grid gap-4">
          <label className="text-body flex gap-2">
            <input
              type="checkbox"
              checked={existing}
              onChange={(e) => setExisting(e.target.checked)}
            />
            I already have an account and am signed in
          </label>
          {!existing && (
            <>
              <label className="text-body grid gap-1">
                Your name
                <input
                  required
                  minLength={2}
                  maxLength={120}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="h-10 rounded-lg border border-[var(--border)] bg-[var(--background)] px-3"
                />
              </label>
              <label className="text-body grid gap-1">
                Password
                <input
                  required
                  type="password"
                  minLength={12}
                  autoComplete="new-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="h-10 rounded-lg border border-[var(--border)] bg-[var(--background)] px-3"
                />
              </label>
            </>
          )}
          <button
            disabled={busy}
            className="text-button rounded-lg bg-[var(--accent)] px-4 py-3 text-[#061626] disabled:opacity-60"
          >
            {busy ? "Please wait…" : "Accept invitation"}
          </button>
        </form>
        {message && (
          <p role="status" className="text-body text-[var(--muted)]">
            {message}
          </p>
        )}
        <Link href="/login" className="text-body text-[var(--accent)]">
          Go to sign in
        </Link>
      </section>
    </main>
  );
}
