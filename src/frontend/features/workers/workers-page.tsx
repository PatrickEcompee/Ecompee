"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import { Archive, Plus } from "lucide-react";
import { Button } from "@/frontend/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/frontend/components/ui/dialog";
import { Input } from "@/frontend/components/ui/input";
import { EmptyState } from "@/frontend/components/shared/empty-state";
import { listSubcontractors, type SubcontractorRecord } from "@/frontend/services/subcontractors";
import {
  createWorker,
  archiveWorker,
  listWorkers,
  type WorkerRecord,
} from "@/frontend/services/workers";

export function WorkersPage({
  organizationId,
  canManage,
}: {
  organizationId: string;
  canManage: boolean;
}) {
  const [workers, setWorkers] = useState<WorkerRecord[]>([]);
  const [companies, setCompanies] = useState<SubcontractorRecord[]>([]);
  const [status, setStatus] = useState<"active" | "archived">("active");
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [form, setForm] = useState({ name: "", trade: "", role: "", subcontractorId: "" });

  const refresh = useCallback(async () => {
    try {
      const [workerResult, companyResult] = await Promise.all([
        listWorkers(organizationId, status),
        listSubcontractors(organizationId),
      ]);
      setWorkers(workerResult.workers);
      setCompanies(companyResult.subcontractors);
      setError("");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Workers could not be loaded.");
    }
  }, [organizationId, status]);

  useEffect(() => {
    let active = true;
    Promise.all([listWorkers(organizationId, status), listSubcontractors(organizationId)])
      .then(([workerResult, companyResult]) => {
        if (active) {
          setWorkers(workerResult.workers);
          setCompanies(companyResult.subcontractors);
          setError("");
        }
      })
      .catch((cause: unknown) => {
        if (active)
          setError(cause instanceof Error ? cause.message : "Workers could not be loaded.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [organizationId, status]);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    try {
      await createWorker(organizationId, form);
      setOpen(false);
      setForm({ name: "", trade: "", role: "", subcontractorId: "" });
      await refresh();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Worker could not be saved.");
    } finally {
      setSaving(false);
    }
  }

  async function archive(worker: WorkerRecord) {
    try {
      await archiveWorker(organizationId, worker.id);
      await refresh();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Worker could not be archived.");
    }
  }

  return (
    <>
      <div className="workspace-page-heading">
        <div>
          <p className="eyebrow">WORKFORCE RECORDS</p>
          <h1>Workers</h1>
          <p>Workers are linked to their subcontractor company.</p>
        </div>
        {canManage && (
          <Button onClick={() => setOpen(true)}>
            <Plus size={16} /> Add worker
          </Button>
        )}
      </div>
      <div className="mb-4 flex gap-2">
        {(["active", "archived"] as const).map((value) => (
          <button
            key={value}
            type="button"
            onClick={() => setStatus(value)}
            className={`text-filter rounded-full px-3 py-2 ${status === value ? "bg-[var(--accent)] text-[#061626]" : "bg-[var(--surface)] text-[var(--muted)]"}`}
          >
            {value === "active" ? "Active" : "Archived"}
          </button>
        ))}
      </div>
      {error && (
        <p role="alert" className="text-body-small mb-3 text-red-400">
          {error}
        </p>
      )}
      {loading ? (
        <p className="text-body-small text-[var(--muted)]">Loading workers…</p>
      ) : workers.length === 0 ? (
        <EmptyState
          title="No workers yet"
          description="Add a worker and link them to a subcontractor."
        />
      ) : (
        <div className="overflow-x-auto rounded-2xl border border-[var(--border)] bg-[var(--surface)]">
          <table className="w-full min-w-[620px] text-left">
            <thead>
              <tr className="border-b border-[var(--border)]">
                {[
                  "Worker",
                  "Role",
                  "Trade",
                  "Subcontractor",
                  "Status",
                  ...(canManage ? [""] : []),
                ].map((heading) => (
                  <th
                    key={heading}
                    className="text-caption px-4 py-3 font-semibold tracking-[.1em] text-[var(--muted)] uppercase"
                  >
                    {heading}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {workers.map((worker) => (
                <tr key={worker.id} className="border-b border-[var(--border)]/50">
                  <td className="text-body-small px-4 py-4">{worker.name}</td>
                  <td className="text-body-small px-4">{worker.role}</td>
                  <td className="text-body-small px-4">{worker.trade}</td>
                  <td className="text-body-small px-4">{worker.company}</td>
                  <td className="text-body-small px-4">{worker.status}</td>
                  {canManage && (
                    <td className="px-4">
                      {status === "active" && (
                        <button
                          type="button"
                          onClick={() => void archive(worker)}
                          aria-label={`Archive ${worker.name}`}
                        >
                          <Archive size={14} />
                        </button>
                      )}
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {canManage && (
        <Dialog open={open} onOpenChange={setOpen}>
          <DialogContent>
            <DialogTitle>Add worker</DialogTitle>
            <DialogDescription>Link the worker to an active subcontractor.</DialogDescription>
            <form onSubmit={submit} className="grid gap-3">
              <label className="text-body-small grid gap-1">
                Name
                <Input
                  required
                  value={form.name}
                  onChange={(event) => setForm({ ...form, name: event.target.value })}
                />
              </label>
              <label className="text-body-small grid gap-1">
                Role
                <Input
                  required
                  value={form.role}
                  onChange={(event) => setForm({ ...form, role: event.target.value })}
                />
              </label>
              <label className="text-body-small grid gap-1">
                Trade
                <Input
                  required
                  value={form.trade}
                  onChange={(event) => setForm({ ...form, trade: event.target.value })}
                />
              </label>
              <label className="text-body-small grid gap-1">
                Subcontractor
                <select
                  required
                  value={form.subcontractorId}
                  onChange={(event) => setForm({ ...form, subcontractorId: event.target.value })}
                  className="h-10 rounded-xl border border-[var(--border)] bg-[var(--surface-raised)] px-3"
                >
                  <option value="">Choose company</option>
                  {companies
                    .filter((company) => company.status === "active")
                    .map((company) => (
                      <option key={company.id} value={company.id}>
                        {company.name}
                      </option>
                    ))}
                </select>
              </label>
              {error && (
                <p role="alert" className="text-body-small text-red-400">
                  {error}
                </p>
              )}
              <div className="flex justify-end gap-2">
                <Button type="button" variant="secondary" onClick={() => setOpen(false)}>
                  Cancel
                </Button>
                <Button disabled={saving}>{saving ? "Saving…" : "Save worker"}</Button>
              </div>
            </form>
          </DialogContent>
        </Dialog>
      )}
    </>
  );
}
