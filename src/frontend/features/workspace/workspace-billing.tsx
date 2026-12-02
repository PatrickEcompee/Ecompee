"use client";

import Link from "next/link";
import { EmptyState } from "@/frontend/components/shared/empty-state";

export function WorkspaceBilling({ workspaceName }: { workspaceName?: string }) {
  return (
    <>
      <div className="workspace-page-heading">
        <div>
          <p className="eyebrow">SUBSCRIPTION</p>
          <h1>Billing</h1>
          <p>
            Subscription details and plan configuration for {workspaceName || "this workspace"}.
          </p>
        </div>
      </div>
      <EmptyState
        title="No subscription found"
        description="Plan and payment information will appear here when billing is connected."
      />
      <section className="mt-4 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5">
        <span className="text-metadata tracking-[.12em] text-[var(--muted)]">
          NEED A MANAGED ROLLOUT?
        </span>
        <p className="text-body-small mt-4 leading-5 text-[var(--muted)]">
          Contact us to discuss a managed setup for multiple company workspaces.
        </p>
        <Link
          href="/contact"
          className="text-body-small mt-4 inline-block rounded-xl border border-[var(--border)] bg-[var(--surface-raised)] px-4 py-2"
        >
          Request a demo ?
        </Link>
      </section>
    </>
  );
}
