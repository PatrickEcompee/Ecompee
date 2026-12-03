"use client";
import Link from "next/link";
import { useState } from "react";
import { Archive, CalendarClock, Pencil, Plus, Search } from "lucide-react";
import { useWorkspaceState } from "@/frontend/features/workspace/workspace-state-provider";
import { EmptyState } from "@/frontend/components/shared/empty-state";
import { StatusBadge } from "@/frontend/features/workspace/data-grid";

export function WorkersOverview({
  basePath,
  canAdd,
  onAdd,
  onEdit,
  onArchive,
  onImport,
  initialArchived = false,
  recordsStatus = "ready",
}: {
  basePath: string;
  canAdd: boolean;
  onAdd: () => void;
  onEdit: (id: string) => void;
  onArchive: (id: string) => void;
  onImport?: () => void;
  initialArchived?: boolean;
  recordsStatus?: "loading" | "ready" | "unavailable";
}) {
  const { state } = useWorkspaceState();
  const [query, setQuery] = useState("");
  const [industry, setIndustry] = useState("All industries");
  const [archived, setArchived] = useState(initialArchived);
  const workers = state.workers
    .filter((worker) => (archived ? worker.status === "Archived" : worker.status === "Active"))
    .filter(
      (w) =>
        `${w.name} ${w.industry} ${w.company}`.toLowerCase().includes(query.toLowerCase()) &&
        (industry === "All industries" || w.industry === industry),
    );
  return (
    <>
      <div className="workspace-page-heading">
        <div>
          <p className="eyebrow">WORKFORCE EVIDENCE</p>
          <h1>Workers</h1>
          <p>
            Each worker is linked to a subcontractor. Training certificates stay separate from
            company insurance records.
          </p>
        </div>
        <div className="flex gap-2">
          {canAdd && onImport && (
            <button
              type="button"
              onClick={onImport}
              className="text-button inline-flex items-center gap-2 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-4 py-3"
            >
              Import records
            </button>
          )}
          {canAdd && (
            <button
              type="button"
              onClick={onAdd}
              className="text-button inline-flex items-center gap-2 rounded-xl bg-[var(--accent)] px-4 py-3 text-[#061626]"
            >
              <Plus size={16} /> Add worker
            </button>
          )}
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-3">
        <label className="relative min-w-[180px] flex-1">
          <Search className="absolute top-3 left-3 text-[var(--muted)]" size={15} />
          <input
            aria-label="Search workers"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search worker, industry or subcontractor"
            className="text-body-small h-10 w-full rounded-xl border border-[var(--border)] bg-[var(--surface-raised)] pl-9 outline-none focus:border-[var(--accent)]"
          />
        </label>
        <select
          aria-label="Industry"
          value={industry}
          onChange={(e) => setIndustry(e.target.value)}
          className="text-body-small h-10 rounded-xl border border-[var(--border)] bg-[var(--surface-raised)] px-3"
        >
          <option>All industries</option>
          {state.industries.map((item) => (
            <option key={item.value} value={item.value}>{item.label}</option>
          ))}
        </select>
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
      <p className="text-body-small my-4 text-[var(--muted)]">
        {recordsStatus === "ready"
          ? `${workers.length} workers shown`
          : recordsStatus === "loading"
            ? "Loading workers"
            : "— workers shown"}
      </p>
      <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
        {workers.map((w) => (
          <article
            key={w.id}
            className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4"
          >
            <div className="flex items-start gap-3">
              <span className="text-body-small flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[var(--surface-raised)] font-semibold text-[var(--accent)]">
                {w.name
                  .split(" ")
                  .map((part) => part[0])
                  .slice(0, 2)
                  .join("")}
              </span>
              <span className="min-w-0 flex-1">
                <strong className="text-body-small block truncate">{w.name}</strong>
                <small className="text-metadata text-[var(--muted)]">{w.role}</small>
              </span>
              <StatusBadge status={w.status} />
            </div>
            <p className="text-metadata mt-4 truncate text-[var(--muted)]">
              {w.company} · {state.industries.find((item) => item.value === w.industry)?.label ?? w.industry}
            </p>
            <div className="mt-4 grid grid-cols-3 gap-2">
              {[
                ["Requirements", "—"],
                ["Missing", "—"],
                ["Awaiting", "—"],
              ].map(([label, value]) => (
                <div key={label}>
                  <span className="text-caption block text-[var(--muted)] uppercase">{label}</span>
                  <strong className="text-body mt-1 block">{value}</strong>
                </div>
              ))}
            </div>
            <div className="text-metadata mt-3 flex items-center justify-between border-t border-[var(--border)] pt-3 text-[var(--muted)]">
              <span className="inline-flex items-center gap-1">
                <CalendarClock size={12} />
                Evidence data unavailable
              </span>
              <Link className="text-[var(--accent)]" href={`${basePath}/workers/${w.id}`}>
                Open ↗
              </Link>
            </div>
            {canAdd && !archived && (
              <div className="mt-3 flex justify-end gap-2 border-t border-[var(--border)] pt-3">
                <button
                  type="button"
                  aria-label={`Edit ${w.name}`}
                  onClick={() => onEdit(w.id)}
                  className="rounded-lg border border-[var(--border)] bg-[var(--surface-raised)] p-2"
                >
                  <Pencil size={14} />
                </button>
                <button
                  type="button"
                  aria-label={`Archive ${w.name}`}
                  onClick={() => onArchive(w.id)}
                  className="rounded-lg border border-[var(--border)] bg-[var(--surface-raised)] p-2"
                >
                  <Archive size={14} />
                </button>
              </div>
            )}
          </article>
        ))}
      </div>
      {workers.length === 0 && (
        <EmptyState
          title={
            recordsStatus === "loading"
              ? "Loading workers"
              : recordsStatus === "ready"
                ? archived
                  ? "No archived workers"
                  : "No workers found"
                : "No records to show"
          }
          description={
            recordsStatus === "ready" ? "No workers match the selected filters." : undefined
          }
        />
      )}
    </>
  );
}
