"use client";

import Link from "next/link";
import { Building2, Users, Plus } from "lucide-react";
import { EmptyState } from "@/frontend/components/shared/empty-state";
import { useWorkspaceState } from "@/frontend/features/workspace/workspace-state-provider";

export function CompanyOverview({
  basePath,
  workspaceName,
  userName,
  recordsStatus = "loading",
  onAdd,
}: {
  basePath: string;
  workspaceName?: string;
  userName?: string | null;
  recordsStatus?: "loading" | "ready" | "unavailable";
  onAdd: () => void;
}) {
  const { state } = useWorkspaceState();
  const subcontractors = state.subcontractors.filter((company) => company.status === "Active");
  const workers = state.workers.filter((worker) => worker.status === "Active");

  return (
    <>
      <div className="workspace-page-heading">
        <div>
          <p className="eyebrow">{(workspaceName || "COMPANY WORKSPACE").toUpperCase()}</p>
          <h1>{userName ? `Welcome, ${userName}` : "Company dashboard"}</h1>
          <p>Manage subcontractor and worker records for this workspace.</p>
        </div>
        <button
          type="button"
          onClick={onAdd}
          className="text-button inline-flex items-center gap-2 rounded-xl bg-[var(--accent)] px-4 py-3 text-[#061626]"
        >
          <Plus size={16} /> Add subcontractor
        </button>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        {[
          { label: "Active subcontractors", count: recordsStatus === "ready" ? subcontractors.length : "—", icon: Building2 },
          { label: "Active workers", count: recordsStatus === "ready" ? workers.length : "—", icon: Users },
        ].map(({ label, count, icon: Icon }) => (
          <section key={label} className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5">
            <span className="text-body-small flex items-center gap-2 text-[var(--muted)]"><Icon size={16} />{label}</span>
            <strong className="text-page-title mt-3 block">{count}</strong>
            {recordsStatus === "unavailable" && <p className="text-metadata mt-2 text-[var(--muted)]">Workspace records unavailable.</p>}
          </section>
        ))}
      </div>

      <section className="mt-4 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h2 className="text-card-title font-semibold">Subcontractors</h2>
            <p className="text-body-small mt-1 text-[var(--muted)]">Live records from this workspace.</p>
          </div>
          <Link href={`${basePath}/subcontractors`} className="text-body-small text-[var(--accent)]">View all</Link>
        </div>
        {recordsStatus === "ready" && subcontractors.length > 0 ? (
          <div className="mt-4 divide-y divide-[var(--border)]">
            {subcontractors.slice(0, 5).map((company) => (
              <Link key={company.id} href={`${basePath}/subcontractors/${company.id}`} className="text-body-small flex justify-between gap-3 py-3">
                <span>{company.name}<small className="text-metadata mt-1 block text-[var(--muted)]">{company.trade}</small></span>
                <span className="text-[var(--muted)]">{company.workers} workers</span>
              </Link>
            ))}
          </div>
        ) : (
          <EmptyState className="mt-3" title={recordsStatus === "loading" ? "Loading records" : recordsStatus === "ready" ? "No subcontractors yet" : "Workspace records unavailable"} />
        )}
      </section>
      <p className="text-body-small mt-4 text-[var(--muted)]">Document evidence, review, expiry, activity, and reporting data will appear when those services are connected.</p>
    </>
  );
}
