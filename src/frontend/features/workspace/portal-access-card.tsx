"use client";
import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import {
  getPortalAccess,
  invitePortalUser,
  setPortalAccessEnabled,
  type PortalAccess,
} from "@/frontend/services/subcontractors";

const button =
  "text-body-small rounded-xl border border-[var(--border)] bg-[var(--surface-raised)] px-3 py-2 disabled:cursor-not-allowed disabled:opacity-50";

function describe(portal: PortalAccess) {
  if (portal.status === "active") return "Active. This subcontractor can sign in.";
  if (portal.status === "invited")
    return portal.inviteExpired ? "Invitation expired." : "Invitation sent, not accepted yet.";
  if (portal.status === "disabled") return "Turned off. This subcontractor cannot sign in.";
  return "No portal login yet.";
}

export function PortalAccessCard({
  organizationId,
  subcontractorId,
  className,
}: {
  organizationId: string;
  subcontractorId: string;
  className: string;
}) {
  const [portal, setPortal] = useState<PortalAccess | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const load = useCallback(
    () =>
      getPortalAccess(organizationId, subcontractorId).then(
        (result) => {
          setPortal(result.portal);
          setError("");
        },
        (cause: Error) => setError(cause.message),
      ),
    [organizationId, subcontractorId],
  );

  useEffect(() => {
    void load();
  }, [load]);

  async function run(action: () => Promise<unknown>, success: string) {
    setBusy(true);
    try {
      await action();
      toast.success(success);
    } catch (cause) {
      toast.error(cause instanceof Error ? cause.message : "Something went wrong.");
    }
    await load();
    setBusy(false);
  }

  const canInvite =
    portal?.status === "none" ||
    portal?.status === "invited" ||
    (portal?.status === "disabled" && !portal.hasAccount);

  return (
    <section className={className}>
      <h2 className="text-card-title font-semibold">Portal access</h2>
      {error && (
        <p role="alert" className="text-body-small mt-3 text-[var(--muted)]">
          {error}
        </p>
      )}
      {!error && !portal && <p className="text-body-small mt-3 text-[var(--muted)]">Loading…</p>}
      {portal && (
        <>
          <p className="text-body-small mt-3 [word-spacing:0.15em]">{describe(portal)}</p>
          <p className="text-body-small mt-2 break-all text-[var(--muted)]">{portal.email}</p>
          <div className="mt-4 flex flex-wrap gap-2">
            {canInvite && (
              <button
                type="button"
                disabled={busy}
                className={button}
                onClick={() =>
                  run(
                    () => invitePortalUser(organizationId, subcontractorId),
                    "Invitation sent.",
                  )
                }
              >
                {portal.status === "invited" ? "Resend invite" : "Invite to portal"}
              </button>
            )}
            {(portal.status === "active" || portal.status === "invited") && (
              <button
                type="button"
                disabled={busy}
                className={button}
                onClick={() =>
                  run(
                    () => setPortalAccessEnabled(organizationId, subcontractorId, false),
                    "Portal access turned off.",
                  )
                }
              >
                Turn off access
              </button>
            )}
            {portal.status === "disabled" && portal.hasAccount && (
              <button
                type="button"
                disabled={busy}
                className={button}
                onClick={() =>
                  run(
                    () => setPortalAccessEnabled(organizationId, subcontractorId, true),
                    "Portal access turned on.",
                  )
                }
              >
                Turn on access
              </button>
            )}
          </div>
        </>
      )}
    </section>
  );
}
