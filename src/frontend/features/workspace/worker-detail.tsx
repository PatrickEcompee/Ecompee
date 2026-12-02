"use client";
import { useRouter } from "next/navigation";
import { Building2 } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/frontend/components/ui/dialog";
import { useWorkspaceState } from "@/frontend/features/workspace/workspace-state-provider";
import { WorkersOverview } from "@/frontend/features/workspace/workers-overview";
import type { WorkspaceWorker } from "@/frontend/features/workspace/workspace-state";
import { EvidenceMetadataPanel } from "@/frontend/features/workspace/evidence-metadata";
export function WorkerDetail({
  worker,
  basePath,
  organizationId,
  canEdit,
  onAdd,
  onEdit,
  onArchive,
}: {
  worker: WorkspaceWorker;
  basePath: string;
  organizationId: string;
  canEdit: boolean;
  onAdd: () => void;
  onEdit: (id: string) => void;
  onArchive: (id: string) => void;
}) {
  const router = useRouter();
  const { state } = useWorkspaceState();
  const company = state.subcontractors.find((s) => s.id === worker.companyId);
  return (
    <>
      <WorkersOverview
        basePath={basePath}
        canAdd={canEdit}
        onAdd={onAdd}
        onEdit={onEdit}
        onArchive={onArchive}
        initialArchived={worker.status === "Archived"}
      />
      <Dialog
        open
        onOpenChange={(open) => {
          if (!open) router.push(`${basePath}/workers`);
        }}
      >
        <DialogContent className="!fixed !top-0 !right-0 !left-auto !h-dvh !w-full !max-w-[430px] !translate-x-0 !translate-y-0 !overflow-y-auto !rounded-none">
          <div className="p-5">
            <div className="flex items-start justify-between">
              <div>
                <DialogTitle>{worker.name}</DialogTitle>
                <DialogDescription>
                  {worker.role} · {worker.company}
                </DialogDescription>
              </div>
            </div>
            <div className="mt-5 grid grid-cols-2 gap-2">
              {[
                ["Requirements", "—"],
                ["Missing", "—"],
                ["Awaiting review", "—"],
                ["Nearest expiry", "—"],
              ].map(([a, b]) => (
                <div
                  key={a}
                  className="rounded-xl border border-[var(--border)] bg-[var(--surface-raised)] p-3"
                >
                  <span className="text-caption block text-[var(--muted)] uppercase">{a}</span>
                  <strong className="text-body mt-2 block">{b}</strong>
                </div>
              ))}
            </div>
            <h2 className="text-card-title mt-5 font-semibold tracking-[.12em] text-[var(--muted)]">
              <Building2 size={14} className="mr-2 inline" />
              SUBCONTRACTOR
            </h2>
            <div className="text-body-small mt-2 rounded-xl border border-[var(--border)] bg-[var(--surface-raised)] p-3">
              {worker.company}
              <small className="mt-1 block text-[var(--muted)]">
                {company?.trade} · {company?.contact}
              </small>
            </div>
            <div className="mt-5">
              <EvidenceMetadataPanel
                organizationId={organizationId}
                ownerType="worker"
                ownerId={worker.id}
                subcontractorId={worker.companyId}
                trade={worker.trade}
                editable={canEdit && worker.status === "Active"}
              />
            </div>
            {canEdit && (
              <button
                type="button"
                disabled
                title="Document request workflow is unavailable"
                className="text-body-small mt-6 w-full rounded-xl bg-[var(--accent)] px-4 py-3 font-semibold text-[#061626] opacity-50"
              >
                Request worker documents
              </button>
            )}
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
