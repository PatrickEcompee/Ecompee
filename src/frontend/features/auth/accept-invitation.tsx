"use client";
import Link from "next/link";
import { signIn } from "next-auth/react";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { toast } from "sonner";
import { postAuth } from "@/frontend/services/auth";
import { pageRoutes } from "@/shared/routes/pages";
import { PasswordInput } from "@/frontend/components/ui/password-input";

type InvitationResponse = {
  data?: { message?: string; email?: string; sessionMatchesInvite?: boolean };
  error?: { message?: string };
};

export function AcceptInvitation({
  token,
  invitation: details,
}: {
  token: string;
  invitation: { email: string; hasAccount: boolean; signedIn: boolean } | null;
}) {
  const router = useRouter();
  const existing = Boolean(details?.hasAccount);
  const [name, setName] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    try {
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

      toast.success(invitation.message ?? "Invitation accepted.");
      const open = (path: string) => {
        router.replace(path);
        router.refresh();
      };

      if (invitation.sessionMatchesInvite) {
        open(pageRoutes.workspace);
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
          toast.info("Sign in to finish setting up your account.");
          open(pageRoutes.login);
          return;
        }
        const signInResult = await signIn("credentials", {
          preAuthToken: challenge.challengeToken,
          redirect: false,
        });
        open(signInResult?.ok && !signInResult.error ? pageRoutes.workspace : pageRoutes.login);
      } catch {
        open(pageRoutes.login);
      }
    } catch {
      toast.error("Unable to accept invitation. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  const field = "h-10 rounded-lg border border-[var(--border)] bg-[var(--background)] px-3";
  const primary =
    "text-button rounded-lg bg-[var(--accent)] px-4 py-3 text-center text-[#061626]! disabled:opacity-60";
  const needsSignIn = existing && !details?.signedIn;

  return (
    <main className="flex min-h-[100svh] items-center justify-center px-5 py-12">
      <section className="grid w-full max-w-md gap-4 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-7">
        <h1 className="text-section-title">
          {!details
            ? "Invitation not valid"
            : existing
              ? "Accept invitation"
              : "Create your account"}
        </h1>
        {!details ? (
          <p className="text-body text-[var(--muted)]">
            This link has expired or was already used. Ask for a new invitation.
          </p>
        ) : (
          <>
            <p className="text-body break-all text-[var(--muted)]">{details.email}</p>
            {needsSignIn ? (
              <>
                <p className="text-body">
                  You already have an account. Sign in, then open the invitation link again.
                </p>
                <Link href={pageRoutes.login} className={primary}>
                  Sign in
                </Link>
              </>
            ) : (
              <form onSubmit={submit} className="grid gap-4">
                {!existing && (
                  <>
                    <label className="text-body grid gap-1">
                      Your name
                      <input
                        required
                        minLength={2}
                        maxLength={120}
                        autoComplete="name"
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                        className={field}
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
                        className={field}
                      />
                      <span className="text-body-small text-[var(--muted)]">
                        At least 12 characters.
                      </span>
                    </label>
                  </>
                )}
                <button disabled={busy} className={primary}>
                  {busy ? "Please wait…" : existing ? "Accept invitation" : "Create account"}
                </button>
              </form>
            )}
          </>
        )}
      </section>
    </main>
  );
}
