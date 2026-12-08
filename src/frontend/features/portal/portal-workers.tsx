"use client";
import { Archive, Building2, CalendarClock, Pencil, Plus, Search, Send } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition, type ComponentProps, type FormEvent } from "react";
import { toast } from "sonner";
import { EmptyState } from "@/frontend/components/shared/empty-state";
import { Button } from "@/frontend/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/frontend/components/ui/dialog";
import { Input } from "@/frontend/components/ui/input";
import { StatusBadge } from "@/frontend/features/workspace/data-grid";
import {
  EvidenceStatusBadge,
  formatDocumentDate,
} from "@/frontend/features/workspace/documents-overview";
import { RequestDocumentsDialog } from "@/frontend/features/workspace/request-documents-dialog";
import { WorkspaceStateProvider } from "@/frontend/features/workspace/workspace-state-provider";
import type { RequirementTemplate } from "@/frontend/services/requirements";
import {
  addPortalWorker,
  createPortalDocumentRequest,
  deactivatePortalWorker,
  updatePortalWorker,
} from "@/frontend/services/portal-workers";
import { workerRoles } from "@/shared/constants/workers";
import { pageRoutes } from "@/shared/routes/pages";

type PortalWorker = {
  id: string;
  name: string;
  industry: string;
  role: string;
  active: boolean;
  addedByYou: boolean;
  shared: boolean;
  documents: {
    requirements: number;
    toUpload: number;
    awaiting: number;
    nearestExpiry: string | null;
    items: {
      id: string;
      documentId: string | null;
      name: string;
      status: ComponentProps<typeof EvidenceStatusBadge>["status"];
    }[];
  };
};

export function PortalWorkers({
  portalId,
  organizationName,
  company,
  templates,
  workers,
  industries,
  defaultIndustry,
}: {
  portalId: string;
  organizationName: string;
  company: { id: string; name: string; email: string; industry: string };
  templates: RequirementTemplate[];
  workers: PortalWorker[];
  industries: { value: string; label: string }[];
  defaultIndustry: string;
}) {
  const router = useRouter();
  const [editing, setEditing] = useState<PortalWorker | null>(null);
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [archived, setArchived] = useState(false);
  const [name, setName] = useState("");
  const [industry, setIndustry] = useState(defaultIndustry);
  const [role, setRole] = useState("Operative");
  const [busy, setBusy] = useState(false);
  const [viewingId, setViewingId] = useState<string | null>(null);
  const [requestOpen, setRequestOpen] = useState(false);
  const [refreshing, startRefresh] = useTransition();
  const disabled = busy || refreshing;

  function reset(worker: PortalWorker | null) {
    setEditing(worker);
    setName(worker?.name ?? "");
    setIndustry(worker?.industry ?? defaultIndustry);
    setRole(worker?.role ?? "Operative");
  }

  function openForm(worker: PortalWorker | null) {
    reset(worker);
    setOpen(true);
  }

  const shown = workers.filter(
    (worker) =>
      worker.active !== archived &&
      `${worker.name} ${worker.role}`.toLowerCase().includes(query.toLowerCase()),
  );

  const viewing = workers.find((worker) => worker.id === viewingId);
  const industryLabel = (value: string) =>
    industries.find((option) => option.value === value)?.label ?? value;
  const requestCompany = {
    ...company,
    contact: "",
    status: "Active" as const,
    workers: workers.length,
  };
  const requestWorkers = workers
    .filter((worker) => worker.active && worker.shared)
    .map((worker) => ({
      id: worker.id,
      name: worker.name,
      industry: worker.industry,
      role: worker.role,
      companyId: company.id,
      company: company.name,
      status: "Active" as const,
    }));
  const requestWorker = requestWorkers.find((worker) => worker.id === viewingId);

  async function run(action: () => Promise<unknown>, success: string) {
    setBusy(true);
    try {
      await action();
      toast.success(success);
      startRefresh(() => router.refresh());
      return true;
    } catch (cause) {
      toast.error(cause instanceof Error ? cause.message : "Something went wrong.");
      return false;
    } finally {
      setBusy(false);
    }
  }

  async function save(event: FormEvent) {
    event.preventDefault();
    const input = { name, industry, role };
    const saved = await run(
      () =>
        editing
          ? updatePortalWorker(portalId, editing.id, input)
          : addPortalWorker(portalId, input),
      editing ? "Worker updated." : "Worker added. Share it when you are ready.",
    );
    if (saved) setOpen(false);
  }

  return (
    <>
      <div className="workspace-page-heading">
        <div>
          <p className="eyebrow">WORKFORCE EVIDENCE</p>
          <h1>Workers</h1>
          <p>{organizationName} cannot see a worker you add until you share it.</p>
        </div>
        <button
          type="button"
          onClick={() => openForm(null)}
          className="text-button inline-flex items-center gap-2 rounded-xl bg-[var(--accent)] px-4 py-3 text-[#061626]"
        >
          <Plus size={16} /> Add worker
        </button>
      </div>
      <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-3">
        <label className="relative min-w-[180px] flex-1">
          <Search className="absolute top-3 left-3 text-[var(--muted)]" size={15} />
          <input
            aria-label="Search workers"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search worker or role"
            className="text-body-small h-10 w-full rounded-xl border border-[var(--border)] bg-[var(--surface-raised)] pl-9 outline-none focus:border-[var(--accent)]"
          />
        </label>
        <div className="flex rounded-xl bg-[var(--surface-raised)] p-1">
          {[false, true].map((value) => (
            <button
              key={String(value)}
              type="button"
              aria-pressed={archived === value}
              onClick={() => setArchived(value)}
              className={`text-filter rounded-full px-3 py-2 ${archived === value ? "bg-[var(--accent)] text-[#061626]" : "text-[var(--muted)]"}`}
            >
              {value ? "Archived" : "Active"}
            </button>
          ))}
        </div>
      </div>
      <p className="text-body-small my-4 text-[var(--muted)]">{shown.length} workers shown</p>
      <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
        {shown.map((worker) => (
          <article
            key={worker.id}
            className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4"
          >
            <div className="flex items-start gap-3">
              <span className="text-body-small flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[var(--surface-raised)] font-semibold text-[var(--accent)]">
                {worker.name
                  .split(" ")
                  .map((part) => part[0])
                  .slice(0, 2)
                  .join("")}
              </span>
              <span className="min-w-0 flex-1">
                <strong className="text-body-small block truncate">{worker.name}</strong>
                <small className="text-metadata text-[var(--muted)]">{worker.role}</small>
              </span>
              <StatusBadge status={worker.active ? "Active" : "Archived"} />
            </div>
            <p className="text-metadata mt-4 truncate text-[var(--muted)]">
              {company.name} · {industryLabel(worker.industry)}
            </p>
            <div className="mt-4 grid grid-cols-3 gap-2">
              {[
                ["Requirements", worker.documents.requirements],
                ["Missing", worker.documents.toUpload],
                ["Awaiting", worker.documents.awaiting],
              ].map(([label, value]) => (
                <div key={label}>
                  <span className="text-caption block text-[var(--muted)] uppercase">{label}</span>
                  <strong className="text-body mt-1 block">{value}</strong>
                </div>
              ))}
            </div>
            <div className="text-metadata mt-3 flex items-center justify-between gap-2 border-t border-[var(--border)] pt-3 text-[var(--muted)]">
              <span className="inline-flex min-w-0 items-center gap-1">
                <CalendarClock size={12} aria-hidden="true" />
                <span className="truncate">
                  {!worker.addedByYou
                    ? `Added by ${organizationName}`
                    : worker.shared
                      ? `Shared with ${organizationName}`
                      : "Not shared"}
                </span>
              </span>
              <button
                type="button"
                className="text-accent shrink-0"
                aria-label={`Open ${worker.name}`}
                onClick={() => setViewingId(worker.id)}
              >
                Open ↗
              </button>
            </div>
            {worker.active && worker.addedByYou && (
              <div className="mt-3 flex items-center justify-between gap-2 border-t border-[var(--border)] pt-3">
                <Button
                  size="sm"
                  variant={worker.shared ? "secondary" : "primary"}
                  className={worker.shared ? undefined : "text-[#061626]!"}
                  disabled={disabled}
                  onClick={() =>
                    run(
                      () => updatePortalWorker(portalId, worker.id, { shared: !worker.shared }),
                      worker.shared ? "Sharing stopped." : "Worker shared.",
                    )
                  }
                >
                  {worker.shared ? "Stop sharing" : "Share"}
                </Button>
                <div className="flex gap-2">
                  <button
                    type="button"
                    aria-label={`Edit ${worker.name}`}
                    disabled={disabled}
                    onClick={() => openForm(worker)}
                    className="rounded-lg border border-[var(--border)] bg-[var(--surface-raised)] p-2"
                  >
                    <Pencil size={14} />
                  </button>
                  <button
                    type="button"
                    aria-label={`Archive ${worker.name}`}
                    disabled={disabled}
                    onClick={() => {
                      if (window.confirm(`Archive ${worker.name}?`))
                        void run(
                          () => deactivatePortalWorker(portalId, worker.id),
                          "Worker archived.",
                        );
                    }}
                    className="rounded-lg border border-[var(--border)] bg-[var(--surface-raised)] p-2"
                  >
                    <Archive size={14} />
                  </button>
                </div>
              </div>
            )}
          </article>
        ))}
      </div>
      {shown.length === 0 && (
        <EmptyState
          title={archived ? "No archived workers" : "No workers found"}
          description="No workers match the selected filters."
        />
      )}
      <Dialog open={Boolean(viewing)} onOpenChange={(next) => !next && setViewingId(null)}>
        <DialogContent className="!fixed !top-0 !right-0 !left-auto !h-dvh !w-full !max-w-[430px] !translate-x-0 !translate-y-0 !overflow-y-auto !rounded-none">
          {viewing && (
            <div className="p-5">
              <DialogTitle>{viewing.name}</DialogTitle>
              <DialogDescription>
                {viewing.role} · {company.name}
              </DialogDescription>
              <div className="mt-5 grid grid-cols-2 gap-2">
                {[
                  ["Requirements", viewing.documents.requirements],
                  ["Missing", viewing.documents.toUpload],
                  ["Awaiting review", viewing.documents.awaiting],
                  ["Nearest expiry", formatDocumentDate(viewing.documents.nearestExpiry)],
                ].map(([label, value]) => (
                  <div
                    key={label}
                    className="rounded-xl border border-[var(--border)] bg-[var(--surface-raised)] p-3"
                  >
                    <span className="text-caption block text-[var(--muted)] uppercase">
                      {label}
                    </span>
                    <strong className="text-body mt-2 block">{value}</strong>
                  </div>
                ))}
              </div>
              <h2 className="text-card-title mt-5 font-semibold tracking-[.12em] text-[var(--muted)]">
                <Building2 size={14} className="mr-2 inline" />
                SUBCONTRACTOR
              </h2>
              <div className="text-body-small mt-2 rounded-xl border border-[var(--border)] bg-[var(--surface-raised)] p-3">
                {company.name}
                <small className="mt-1 block text-[var(--muted)]">
                  {industryLabel(company.industry)} · {company.email}
                </small>
              </div>
              <section className="mt-5 rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4">
                <h2 className="text-card-title font-semibold">Worker evidence</h2>
                {viewing.documents.items.length === 0 ? (
                  <EmptyState
                    className="mt-3"
                    title="No worker documents received"
                    description="Request documents for this worker to collect training and competency evidence."
                  />
                ) : (
                  <>
                    <ul className="mt-3 space-y-2">
                      {viewing.documents.items.map((item) => (
                        <li key={item.id} className="flex items-center justify-between gap-2">
                          {item.documentId ? (
                            <Link
                              href={pageRoutes.portalDocumentReview(portalId, item.documentId)}
                              className="text-body-small min-w-0 truncate underline"
                            >
                              {item.name}
                            </Link>
                          ) : (
                            <span className="text-body-small min-w-0 truncate">{item.name}</span>
                          )}
                          <EvidenceStatusBadge status={item.status} />
                        </li>
                      ))}
                    </ul>
                    <Link
                      className="text-body-small text-accent! mt-3 inline-block"
                      href={pageRoutes.portalDocumentsFor(viewing.name)}
                    >
                      Upload in Documents ↗
                    </Link>
                  </>
                )}
              </section>
              {requestWorker ? (
                <button
                  type="button"
                  onClick={() => setRequestOpen(true)}
                  className="text-body-small mt-5 w-full rounded-xl bg-[var(--accent)] px-4 py-3 font-semibold text-[#061626]"
                >
                  <Send size={14} className="mr-2 inline" />
                  Request worker documents
                </button>
              ) : (
                viewing.active && (
                  <p className="text-body-small mt-5 text-[var(--muted)]">
                    Share this worker with {organizationName} to request documents.
                  </p>
                )
              )}
            </div>
          )}
        </DialogContent>
      </Dialog>
      {requestOpen && requestWorker && (
        <WorkspaceStateProvider
          initialState={{
            subcontractors: [requestCompany],
            workers: requestWorkers,
            industries,
          }}
        >
          <RequestDocumentsDialog
            open
            onOpenChange={setRequestOpen}
            organizationId=""
            target={{ ownerType: "worker", worker: requestWorker, company: requestCompany }}
            initialTemplates={templates}
            createRequest={(input) => createPortalDocumentRequest(portalId, input)}
            onCreated={() => startRefresh(() => router.refresh())}
          />
        </WorkspaceStateProvider>
      )}
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-h-[calc(100dvh-2rem)] max-w-[560px] overflow-y-auto p-0">
          <div className="border-b border-[var(--border)] px-5 py-4">
            <DialogTitle className="text-card-title font-semibold">
              {editing ? "Edit worker" : "Add worker"}
            </DialogTitle>
            <DialogDescription className="text-body-small mt-1 text-[var(--muted)]">
              Add your worker and keep their training separate from company insurance.
            </DialogDescription>
          </div>
          <form className="dialog-form px-5 py-5" onSubmit={save}>
            <label className="workspace-field">
              <span>Name</span>
              <Input
                required
                maxLength={120}
                placeholder="Full name"
                value={name}
                onChange={(event) => setName(event.target.value)}
              />
            </label>
            <div className="form-grid">
              <label className="workspace-field">
                <span>Industry</span>
                <select
                  required
                  value={industry}
                  onChange={(event) => setIndustry(event.target.value)}
                >
                  {industries.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </select>
              </label>
              <label className="workspace-field">
                <span>Role</span>
                <select required value={role} onChange={(event) => setRole(event.target.value)}>
                  {(workerRoles.includes(role) ? workerRoles : [role, ...workerRoles]).map(
                    (option) => (
                      <option key={option}>{option}</option>
                    ),
                  )}
                </select>
              </label>
            </div>
            <div className="dialog-actions border-t border-[var(--border)] pt-4">
              <Button type="button" variant="secondary" onClick={() => setOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={disabled} className="text-[#061626]!">
                {editing ? "Save worker" : "Add worker"}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </>
  );
}
