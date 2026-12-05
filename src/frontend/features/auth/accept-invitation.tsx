"use client";
import Link from "next/link";
import { signIn } from "next-auth/react";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { toast } from "sonner";
import { postAuth } from "@/frontend/services/auth";
import { PasswordInput } from "@/frontend/components/ui/password-input";

type InvitationResponse = {
  data?: { message?: string; email?: string; sessionMatchesInvite?: boolean };
  error?: { message?: string };
};

export function AcceptInvitation() {
  const router = useRouter();
  const [existing, setExisting] = useState(false);
  const [name, setName] = useState("");
  const [password, setPassword] = useState("");
  const [accepted, setAccepted] = useState(false);
  const [canOpenDashboard, setCanOpenDashboard] = useState(false);
  const [busy, setBusy] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    try {
      const token = new URLSearchParams(window.location.search).get("token");
      const result = await postAuth<InvitationResponse>("accept-invitation", {
        token,
        name: existing ? "" : name,
        password: existing ? "" : password,
      });
      const invitation = result.payload?.data;
      if (!result.ok || !invitation?.email) {
        toast.error(result.payload?.error?.message ?? "Unable to accept invitation.");
        return;
      }

      setAccepted(true);
      toast.success(invitation.message ?? "Invitation accepted.");
      window.history.replaceState(null, "", "/invite");

      if (invitation.sessionMatchesInvite) {
        setCanOpenDashboard(true);
        return;
      }

      try {
        const preAuth = await postAuth<{
          data?: { challengeToken?: string; mfaRequired?: boolean; enrollmentRequired?: boolean };
        }>("pre-auth", { email: invitation.email, password });
        const challenge = preAuth.payload?.data;
        if (
          !preAuth.ok ||
          !challenge?.challengeToken ||
          challenge.mfaRequired ||
          challenge.enrollmentRequired
        ) {
          toast.info(
            "Invitation accepted. Sign in to complete account security and open your workspace.",
          );
          return;
        }
        const signInResult = await signIn("credentials", {
          preAuthToken: challenge.challengeToken,
          redirect: false,
        });
        if (signInResult?.ok && !signInResult.error) {
          setCanOpenDashboard(true);
        } else {
          toast.info("Invitation accepted. Sign in to open your workspace.");
        }
      } catch {
        toast.info("Invitation accepted. Sign in to open your workspace.");
      } finally {
        setPassword("");
      }
    } catch {
      toast.error("Unable to accept invitation. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="flex min-h-[100svh] items-center justify-center px-5 py-12">
      <section className="grid w-full max-w-md gap-4 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-7">
        <h1 className="text-page-title font-semibold">Accept invitation</h1>
        {accepted ? (
          <>
            {canOpenDashboard ? (
              <button
                type="button"
                onClick={() => {
                  router.replace("/workspace");
                  router.refresh();
                }}
                className="text-button rounded-lg bg-[var(--accent)] px-4 py-3 text-[#061626]"
              >
                Go to dashboard
              </button>
            ) : (
              <Link href="/login" className="text-body text-[var(--accent)]">
                Sign in to continue
              </Link>
            )}
          </>
        ) : (
          <>
            <p className="text-body text-[var(--muted)]">
              If you already have an account, sign in with the invited email first and reopen this
              link. Otherwise, create your account below.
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
                    <PasswordInput
                      required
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
            <Link href="/login" className="text-body text-[var(--accent)]">
              Go to sign in
            </Link>
          </>
        )}
      </section>
    </main>
  );
}
