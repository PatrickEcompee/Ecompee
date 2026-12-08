"use client";
import Link from "next/link";
import { useState } from "react";
import { Archive, GraduationCap, Pencil, Plus, Send } from "lucide-react";
import { useWorkspaceState } from "@/frontend/features/workspace/workspace-state-provider";
import { StatusBadge } from "@/frontend/features/workspace/data-grid";
import { EmptyState } from "@/frontend/components/shared/empty-state";
import type { WorkspaceSubcontractor } from "@/frontend/features/workspace/workspace-state";
import { OwnerEvidenceList } from "@/frontend/features/workspace/documents-overview";
import { RequestDocumentsDialog } from "@/frontend/features/workspace/request-documents-dialog";
import { PortalAccessCard } from "@/frontend/features/workspace/portal-access-card";
const panel = "rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5";
export function SubcontractorDetail({
  sub,
  basePath,
  organizationId,
  editable,
  onArchive,
  onEdit,
  onWorker,
}: {
  sub: WorkspaceSubcontractor;
  basePath: string;
  organizationId: string;
  editable: boolean;
  onArchive: () => void;
  onEdit: () => void;
  onWorker: () => void;
}) {
  const { state } = useWorkspaceState();
  const workers = state.workers.filter((w) => w.companyId === sub.id && w.status === "Active");
  const canManage = editable && sub.status === "Active";
  const [requestOpen, setRequestOpen] = useState(false);
  const unavailable = "—";
  return (
    <>
      <Link
        href={`${basePath}/subcontractors`}
        className="text-body-small mb-5 inline-block text-[var(--muted)]"
      >
        ← Subcontractors
      </Link>
      <div className="workspace-page-heading">
        <div>
          <p className="eyebrow">
            {(
              state.industries.find((item) => item.value === sub.industry)?.label ?? sub.industry
            ).toUpperCase()}{" "}
            · {workers.length} LINKED WORKERS
          </p>
          <h1>{sub.name}</h1>
          <p>{sub.address || `${sub.contact} · ${sub.email}`}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          {canManage && (
            <button
              type="button"
              onClick={() => setRequestOpen(true)}
              className="text-body-small rounded-xl bg-[var(--accent)] px-4 py-3 font-semibold text-[#061626]"
            >
              <Send size={14} className="mr-2 inline" />
              Request documents
            </button>
          )}
          {canManage && (
            <>
              <button
                type="button"
                onClick={onEdit}
                className="text-body-small rounded-xl border border-[var(--border)] bg-[var(--surface-raised)] px-4 py-3"
              >
                <Pencil size={14} className="mr-2 inline" />
                Edit
              </button>
              <button
                type="button"
                onClick={onArchive}
                className="text-body-small rounded-xl border border-[var(--border)] bg-[var(--surface-raised)] px-4 py-3"
              >
                <Archive size={14} className="mr-2 inline" />
                Archive
              </button>
            </>
          )}
          {canManage && (
            <Link
              href={`${basePath}/training?subcontractor=${sub.id}`}
              className="text-body-small rounded-xl border border-[var(--border)] bg-[var(--surface-raised)] px-4 py-3"
            >
              <GraduationCap size={14} className="mr-2 inline" />
              Arrange training
            </Link>
          )}
        </div>
      </div>
      <div className="grid items-start gap-3 lg:grid-cols-[3fr_2fr]">
        <div className="space-y-3">
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            {[
              ["Assigned requirements", unavailable],
              ["Missing / outstanding", unavailable],
              ["Awaiting review", unavailable],
              ["Nearest expiry", unavailable],
            ].map(([label, value]) => (
              <div key={label} className={`${panel} p-4`}>
                <span className="text-caption block text-[var(--muted)] uppercase">{label}</span>
                <strong className="text-page-title mt-2 block">{value}</strong>
              </div>
            ))}
          </div>
          <section className={panel}>
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-card-title font-semibold">Workers</h2>
                <p className="text-body-small mt-2 text-[var(--muted)]">
                  Worker training and competency evidence stays separate from company insurance.
                </p>
              </div>
              {canManage && (
                <button
                  type="button"
                  onClick={onWorker}
                  className="text-body-small shrink-0 rounded-xl border border-[var(--border)] bg-[var(--surface-raised)] px-3 py-2"
                >
                  <Plus size={14} className="mr-1 inline" />
                  Add worker
                </button>
              )}
            </div>
            <div className="mt-4 space-y-2">
              {workers.map((w) => (
                <Link
                  key={w.id}
                  href={`${basePath}/workers/${w.id}`}
                  className="text-body-small block rounded-xl border border-[var(--border)] bg-[var(--surface-raised)] p-3"
                >
                  {w.name}
                  <small className="text-metadata mt-1 block text-[var(--muted)]">
                    {state.industries.find((item) => item.value === w.industry)?.label ??
                      w.industry}{" "}
                    · {w.role}
                  </small>
                </Link>
              ))}
              {workers.length === 0 && <EmptyState title="No workers linked" />}
            </div>
          </section>
          <section className={panel}>
            <h2 className="text-card-title font-semibold">Company evidence</h2>
            <OwnerEvidenceList
              organizationId={organizationId}
              basePath={basePath}
              subcontractorId={sub.id}
              emptyTitle="No company documents received"
              emptyDescription="Request documents from the subcontractor to collect company evidence."
            />
          </section>
        </div>
        <div className="space-y-3">
          <section className={panel}>
            <h2 className="text-card-title font-semibold">Contact</h2>
            <p className="text-body-small mt-4">{sub.contact}</p>
            <p className="text-body-small mt-2 text-[var(--muted)]">{sub.email}</p>
            {sub.phone && <p className="text-body-small mt-2 text-[var(--muted)]">{sub.phone}</p>}
            {sub.address && (
              <p className="text-body-small mt-2 text-[var(--muted)]">{sub.address}</p>
            )}
            <p className="text-body-small mt-4">
              <StatusBadge status={sub.status} />
            </p>
          </section>
          {canManage && (
            <PortalAccessCard
              key={`${sub.id}:${sub.email}`}
              organizationId={organizationId}
              subcontractorId={sub.id}
              className={panel}
            />
          )}
          <section className={panel}>
            <h2 className="text-card-title font-semibold">Notes</h2>
            {sub.notes ? (
              <p className="text-body-small mt-3 text-[var(--muted)]">{sub.notes}</p>
            ) : (
              <EmptyState className="mt-3" title="No notes found" />
            )}
          </section>
          <section className={panel}>
            <h2 className="text-card-title font-semibold">Request history</h2>
            <EmptyState
              className="mt-3"
              title="No requests found"
              description="Request history will appear here."
            />
          </section>
        </div>
      </div>
      {requestOpen && (
        <RequestDocumentsDialog
          open
          onOpenChange={setRequestOpen}
          organizationId={organizationId}
          target={{ ownerType: "company", company: sub }}
        />
      )}
    </>
  );
}
