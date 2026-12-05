"use client";

import { useEffect, useState, type FormEvent } from "react";
import Image from "next/image";
import { signOut } from "next-auth/react";
import QRCode from "qrcode";
import { Copy, Download, KeyRound, ShieldCheck, ShieldOff } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/frontend/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/frontend/components/ui/dialog";
import { PasswordInput } from "@/frontend/components/ui/password-input";
import { pageRoutes } from "@/shared/routes/pages";
import {
  beginMfaEnrollment,
  confirmMfaEnrollment,
  disableMfa,
  getMfaStatus,
  regenerateMfaRecoveryCodes,
  type MfaStatus,
} from "@/frontend/services/mfa";

const inputClass =
  "h-10 w-full rounded-lg border border-[var(--border)] bg-[var(--surface-raised)] px-3 text-body-small";
type MfaAction = "enable" | "disable" | "regenerate";

export function MfaSettings({ forcedSetup = false }: { forcedSetup?: boolean }) {
  const [status, setStatus] = useState<MfaStatus | null>(null);
  const [password, setPassword] = useState("");
  const [factor, setFactor] = useState("");
  const [useRecoveryCode, setUseRecoveryCode] = useState(false);
  const [setup, setSetup] = useState<{ secret: string; otpauthUri: string; qr: string } | null>(
    null,
  );
  const [recoveryCodes, setRecoveryCodes] = useState<string[]>([]);
  const [signOutAfterCodes, setSignOutAfterCodes] = useState(false);
  const [activeDialog, setActiveDialog] = useState<MfaAction | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function refreshStatus() {
    try {
      setStatus(await getMfaStatus());
      setError("");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "MFA settings could not be loaded.");
    }
  }

  useEffect(() => {
    let active = true;
    getMfaStatus()
      .then((result) => {
        if (active) {
          setStatus(result);
          if (forcedSetup && result.enrollmentRequired && !result.enabled) {
            setActiveDialog("enable");
          }
        }
      })
      .catch((cause: unknown) => {
        if (active)
          setError(cause instanceof Error ? cause.message : "MFA settings could not be loaded.");
      });
    return () => {
      active = false;
    };
  }, [forcedSetup]);

  function openAction(action: MfaAction) {
    setError("");
    setPassword("");
    setFactor("");
    setUseRecoveryCode(false);
    setSetup(null);
    setActiveDialog(action);
  }

  function handleDialogOpenChange(open: boolean) {
    if (open) return;
    if (recoveryCodes.length > 0 || (forcedSetup && !status?.enabled)) return;
    setActiveDialog(null);
    setSetup(null);
    setPassword("");
    setFactor("");
    setUseRecoveryCode(false);
    setError("");
  }

  async function startEnrollment(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      const result = await beginMfaEnrollment({ currentPassword: password });
      const qr = await QRCode.toDataURL(result.otpauthUri, { margin: 1, width: 240 });
      setSetup({ ...result, qr });
      setPassword("");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "MFA setup could not be started.");
    } finally {
      setBusy(false);
    }
  }

  async function completeEnrollment(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      const result = await confirmMfaEnrollment({ token: factor });
      setRecoveryCodes(result.recoveryCodes);
      setSignOutAfterCodes(true);
      setSetup(null);
      setFactor("");
      setStatus((current) =>
        current
          ? {
              ...current,
              enabled: true,
              recoveryCodesRemaining: result.recoveryCodes.length,
              enrollmentRequired: false,
            }
          : current,
      );
      toast.success("Authenticator verification complete. Save your recovery codes now.");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "That code could not be verified.");
    } finally {
      setBusy(false);
    }
  }

  async function regenerate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      const result = await regenerateMfaRecoveryCodes({
        currentPassword: password,
        tokenOrRecoveryCode: factor,
      });
      setRecoveryCodes(result.recoveryCodes);
      setSignOutAfterCodes(false);
      setPassword("");
      setFactor("");
      await refreshStatus();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Recovery codes could not be regenerated.");
    } finally {
      setBusy(false);
    }
  }

  async function disable(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      await disableMfa({ currentPassword: password, tokenOrRecoveryCode: factor });
      toast.success("MFA disabled. Sign in again to continue.");
      await signOut({ callbackUrl: pageRoutes.login });
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "MFA could not be disabled.");
      setBusy(false);
    }
  }

  function clearRecoveryCodes() {
    setRecoveryCodes([]);
    setFactor("");
    setPassword("");
    setActiveDialog(null);
    setUseRecoveryCode(false);
    if (signOutAfterCodes) void signOut({ callbackUrl: pageRoutes.login });
  }

  const factorFields = (
    <>
      <label className="text-body-small grid gap-1">
        Current password
        <PasswordInput
          className={inputClass}
          autoComplete="current-password"
          required
          value={password}
          onChange={(event) => setPassword(event.target.value)}
        />
      </label>
      <label className="text-body-small grid gap-1">
        {useRecoveryCode ? "Recovery code" : "Authenticator code"}
        <input
          className={inputClass}
          autoComplete={useRecoveryCode ? "off" : "one-time-code"}
          required
          value={factor}
          onChange={(event) => setFactor(event.target.value)}
        />
      </label>
      <button
        type="button"
        onClick={() => {
          setUseRecoveryCode(!useRecoveryCode);
          setFactor("");
        }}
        className="text-body-small justify-self-start text-[var(--accent)]"
      >
        {useRecoveryCode ? "Use authenticator code" : "Use a recovery code"}
      </button>
    </>
  );

  const codesAreVisible = recoveryCodes.length > 0;
  const dialogOpen = codesAreVisible || activeDialog !== null;
  const dialogTitle = codesAreVisible
    ? "Save your recovery codes"
    : activeDialog === "enable"
      ? setup
        ? "Connect your authenticator"
        : "Set up two-factor authentication"
      : activeDialog === "regenerate"
        ? "Regenerate recovery codes"
        : "Disable two-factor authentication";
  const dialogDescription = codesAreVisible
    ? "These codes are shown once. Save them somewhere secure before continuing."
    : activeDialog === "enable"
      ? setup
        ? "Scan the QR code with Google Authenticator, Microsoft Authenticator, or another TOTP app, then verify with a six-digit code."
        : "Confirm your password to begin setting up an authenticator app."
      : activeDialog === "regenerate"
        ? "Generating new codes immediately invalidates all of your previous recovery codes."
        : "Confirm your identity to turn off MFA. You will be signed out after it is disabled.";

  return (
    <>
      <section className="rounded-dashboard-card p-dashboard-card border border-[var(--border)] bg-[var(--surface)]">
        <div className="flex items-start gap-4">
          <span
            className={
              status?.enabled
                ? "flex size-11 shrink-0 items-center justify-center rounded-xl border border-emerald-400/30 bg-emerald-400/10 text-emerald-300"
                : "flex size-11 shrink-0 items-center justify-center rounded-xl border border-[var(--border)] bg-[var(--surface-raised)] text-[var(--muted)]"
            }
          >
            <ShieldCheck aria-hidden="true" size={20} />
          </span>
          <div className="min-w-0 flex-1">
            <h3 className="text-card-title font-semibold">Two-factor authentication</h3>
            <p className="text-body-small mt-1 text-[var(--muted)]">
              Use Google Authenticator, Microsoft Authenticator, or another TOTP app to protect
              sign-ins.
            </p>
          </div>
        </div>
        {error && !dialogOpen && (
          <p role="alert" className="text-metadata mt-3 text-red-300">
            {error}
          </p>
        )}
        {!status ? (
          <p className="text-body-small mt-4 text-[var(--muted)]">Loading security settings...</p>
        ) : (
          <div className="mt-5 flex flex-col gap-4 border-t border-[var(--border)] pt-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="text-body-small flex items-center gap-2 font-semibold">
                <span
                  className={
                    status.enabled
                      ? "size-2 rounded-full bg-emerald-400"
                      : "size-2 rounded-full bg-[var(--muted)]"
                  }
                />
                {status.enabled ? "MFA is enabled" : "MFA is not enabled"}
              </p>
              <p className="text-metadata mt-1 text-[var(--muted)]">
                {status.enabled
                  ? status.recoveryCodesRemaining + " recovery codes remaining"
                  : forcedSetup
                    ? "Set up an authenticator to continue to your workspace."
                    : "Add an extra sign-in check to protect your account."}
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              {status.enabled ? (
                <>
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    onClick={() => openAction("regenerate")}
                  >
                    <KeyRound aria-hidden="true" size={16} /> Regenerate codes
                  </Button>
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    className="text-red-300"
                    onClick={() => openAction("disable")}
                  >
                    <ShieldOff aria-hidden="true" size={16} /> Disable MFA
                  </Button>
                </>
              ) : (
                <Button type="button" onClick={() => openAction("enable")}>
                  <ShieldCheck aria-hidden="true" size={16} /> Set up authenticator
                </Button>
              )}
            </div>
          </div>
        )}
      </section>

      <Dialog open={dialogOpen} onOpenChange={handleDialogOpenChange}>
        <DialogContent
          className="max-h-[calc(100dvh-2rem)] overflow-y-auto p-0"
          showCloseButton={!codesAreVisible && !(forcedSetup && !status?.enabled)}
        >
          <div className="h-1 bg-[var(--accent)]" />
          <div className="p-6 sm:p-7">
            <div className="mb-3 flex items-center gap-3">
              <span className="flex size-10 shrink-0 items-center justify-center rounded-xl border border-[var(--border)] bg-[var(--surface-raised)] text-[var(--accent)]">
                {codesAreVisible ? (
                  <KeyRound aria-hidden="true" size={18} />
                ) : activeDialog === "disable" ? (
                  <ShieldOff aria-hidden="true" size={18} />
                ) : (
                  <ShieldCheck aria-hidden="true" size={18} />
                )}
              </span>
              <DialogTitle className="text-subheading">{dialogTitle}</DialogTitle>
            </div>
            <DialogDescription className="text-body-small leading-6 text-[var(--muted)]">
              {dialogDescription}
            </DialogDescription>
            {error && dialogOpen && (
              <p role="alert" className="text-metadata mt-4 text-red-300">
                {error}
              </p>
            )}

            {codesAreVisible ? (
              <div className="mt-5 grid gap-4">
                <ul className="text-body-small grid grid-cols-2 gap-2 rounded-xl border border-[var(--border)] bg-[var(--surface-raised)] p-4 font-mono">
                  {recoveryCodes.map((code) => (
                    <li key={code}>{code}</li>
                  ))}
                </ul>
                <div className="flex flex-wrap gap-2">
                  <Button
                    type="button"
                    variant="secondary"
                    onClick={async () => {
                      try {
                        await navigator.clipboard.writeText(recoveryCodes.join("\n"));
                        toast.success("Recovery codes copied to clipboard.");
                      } catch {
                        toast.error("Could not copy codes. You can save them as a file instead.");
                      }
                    }}
                  >
                    <Copy aria-hidden="true" size={16} /> Copy codes
                  </Button>
                  <Button
                    type="button"
                    variant="secondary"
                    onClick={() => {
                      const contents = [
                        "ECOMPEE MFA Recovery Codes",
                        "Keep this file somewhere secure. Each code can only be used once.",
                        "",
                        ...recoveryCodes,
                        "",
                      ].join("\n");
                      const fileUrl = URL.createObjectURL(
                        new Blob([contents], { type: "text/plain;charset=utf-8" }),
                      );
                      const link = document.createElement("a");
                      link.href = fileUrl;
                      link.download = "ecompee-mfa-recovery-codes.txt";
                      link.click();
                      window.setTimeout(() => URL.revokeObjectURL(fileUrl), 1000);
                      toast.success("Recovery codes downloaded.");
                    }}
                  >
                    <Download aria-hidden="true" size={16} /> Save codes
                  </Button>
                </div>
                <Button type="button" onClick={clearRecoveryCodes}>
                  I saved these codes
                </Button>
                {signOutAfterCodes && (
                  <p className="text-metadata text-center text-[var(--muted)]">
                    You will sign in again after continuing.
                  </p>
                )}
              </div>
            ) : activeDialog === "enable" ? (
              setup ? (
                <form
                  className="mt-5 grid justify-items-center gap-4"
                  onSubmit={completeEnrollment}
                >
                  {/* The enrollment secret is intentionally displayed only during setup. */}
                  <Image
                    src={setup.qr}
                    alt="Authenticator setup QR code"
                    width={240}
                    height={240}
                    unoptimized
                    className="rounded-xl bg-white p-2"
                  />
                  <p className="text-metadata w-full rounded-lg border border-[var(--border)] bg-[var(--surface-raised)] p-3 break-all text-[var(--muted)]">
                    Setup key: <code className="text-[var(--foreground)]">{setup.secret}</code>
                  </p>
                  <label className="text-body-small grid w-full gap-1">
                    Six-digit authenticator code
                    <input
                      className={inputClass}
                      inputMode="numeric"
                      autoComplete="one-time-code"
                      maxLength={6}
                      required
                      value={factor}
                      onChange={(event) => setFactor(event.target.value)}
                    />
                  </label>
                  <div className="flex w-full flex-col-reverse gap-2 sm:flex-row sm:justify-end">
                    {!forcedSetup && (
                      <Button
                        type="button"
                        variant="secondary"
                        onClick={() => {
                          setSetup(null);
                          setFactor("");
                        }}
                      >
                        Cancel setup
                      </Button>
                    )}
                    <Button type="submit" disabled={busy}>
                      {busy ? "Verifying..." : "Verify and enable MFA"}
                    </Button>
                  </div>
                </form>
              ) : (
                <form className="mt-5 grid gap-4" onSubmit={startEnrollment}>
                  {forcedSetup && (
                    <p className="text-body-small rounded-lg border border-amber-400/30 bg-amber-400/10 p-3 text-amber-200">
                      Your account must enroll an authenticator before you can return to the
                      workspace.
                    </p>
                  )}
                  <label className="text-body-small grid gap-1">
                    Current password
                    <PasswordInput
                      className={inputClass}
                      autoComplete="current-password"
                      required
                      value={password}
                      onChange={(event) => setPassword(event.target.value)}
                    />
                  </label>
                  <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
                    {!forcedSetup && (
                      <Button
                        type="button"
                        variant="secondary"
                        onClick={() => handleDialogOpenChange(false)}
                      >
                        Cancel
                      </Button>
                    )}
                    <Button type="submit" disabled={busy}>
                      {busy ? "Starting..." : "Continue setup"}
                    </Button>
                  </div>
                </form>
              )
            ) : activeDialog === "regenerate" ? (
              <form className="mt-5 grid gap-4" onSubmit={regenerate}>
                {factorFields}
                <Button type="submit" disabled={busy}>
                  {busy ? "Generating..." : "Generate new recovery codes"}
                </Button>
              </form>
            ) : activeDialog === "disable" ? (
              <form className="mt-5 grid gap-4" onSubmit={disable}>
                {factorFields}
                <Button type="submit" variant="destructive" disabled={busy}>
                  {busy ? "Disabling..." : "Disable MFA and sign out"}
                </Button>
              </form>
            ) : null}
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
