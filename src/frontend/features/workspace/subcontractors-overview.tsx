"use client";
import Link from "next/link";
import { useState } from "react";
import { Archive, ArrowRight, Plus, Search } from "lucide-react";
import { useWorkspaceState } from "@/frontend/features/workspace/workspace-state-provider";
import { EmptyState } from "@/frontend/components/shared/empty-state";
import { StatusBadge } from "@/frontend/features/workspace/data-grid";

export function SubcontractorsOverview({
  basePath,
  editable,
  onAdd,
  onArchive,
  onImport,
  recordsStatus = "ready",
}: {
  basePath: string;
  editable: boolean;
  onAdd: () => void;
  onArchive: (id: string) => void;
  onImport?: () => void;
  recordsStatus?: "loading" | "ready" | "unavailable";
}) {
  const { state } = useWorkspaceState();
  const [query, setQuery] = useState("");
  const [industry, setIndustry] = useState("All industries");
  const [archived, setArchived] = useState(false);
  const normalizedQuery = query.trim().toLowerCase();
  const companies = state.subcontractors.filter(
    (sub) => {
      const matchesCompany = `${sub.name} ${sub.industry} ${sub.contact} ${sub.email}`
        .toLowerCase()
        .includes(normalizedQuery);
      const matchesWorker =
        normalizedQuery.length > 0 &&
        state.workers.some(
          (worker) =>
            worker.companyId === sub.id && worker.name.toLowerCase().includes(normalizedQuery),
        );
      return (
        (archived ? sub.status === "Archived" : sub.status !== "Archived") &&
        (industry === "All industries" || sub.industry === industry) &&
        (matchesCompany || matchesWorker)
      );
    },
  );
  return (
    <>
      <div className="workspace-page-heading">
        <div>
          <p className="eyebrow">COMPANY EVIDENCE</p>
          <h1>Subcontractors</h1>
          <p>
            Company records and the evidence pack that sits behind each
            subcontractor.
          </p>
        </div>
        <div className="flex gap-2">
          {editable && onImport && (
            <button
              type="button"
              onClick={onImport}
              className="text-button inline-flex items-center gap-2 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-4 py-3"
            >
              Import records
            </button>
          )}
          {editable && (
            <button
              type="button"
              onClick={onAdd}
              className="text-button inline-flex items-center gap-2 rounded-xl bg-[var(--accent)] px-4 py-3 text-[#061626]"
            >
              <Plus size={16} /> Add subcontractor
            </button>
          )}
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-3">
        <label className="relative min-w-[180px] flex-1">
          <Search size={14} className="absolute top-3 left-3 text-[var(--muted)]" />
          <input
            aria-label="Search subcontractors"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search company, contact or worker"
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
          {[false, true].map((item) => (
            <button
              key={String(item)}
              type="button"
              onClick={() => setArchived(item)}
              className={`text-filter rounded-full px-3 py-2 ${archived === item ? "bg-[var(--accent)] text-[#061626]" : "text-[var(--muted)]"}`}
            >
              {item ? "Archived" : "Active"}
            </button>
          ))}
        </div>
      </div>
      <div className="mt-4 overflow-x-auto rounded-2xl border border-[var(--border)] bg-[var(--surface)]">
        <table className="w-full min-w-[720px] text-left">
          <thead>
            <tr className="border-b border-[var(--border)]">
              {[
                "Company",
                "Contact",
                "Requirements",
                "Outstanding",
                "Nearest expiry",
                "Status",
                "",
              ].map((h) => (
                <th
                  key={h}
                  className="text-caption px-4 py-3 font-semibold tracking-[.1em] text-[var(--muted)] uppercase"
                >
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {companies.map((sub) => (
                <tr key={sub.id} className="border-b border-[var(--border)]/50">
                  <td className="text-body-small px-4 py-4">
                    <Link
                      href={`${basePath}/subcontractors/${sub.id}`}
                      className="hover:text-[var(--accent)]"
                    >
                      {sub.name}
                    </Link>
                    <small className="text-metadata mt-1 block text-[var(--muted)]">
                      {state.industries.find((item) => item.value === sub.industry)?.label ?? sub.industry} · {sub.workers} workers
                    </small>
                  </td>
                  <td className="text-metadata px-4 text-[var(--muted)]">
                    {sub.contact}
                    <small className="mt-1 block">{sub.email}</small>
                  </td>
                  <td className="text-body-small px-4">
                    —
                  </td>
                  <td className="text-body-small px-4">
                    —
                  </td>
                  <td className="text-metadata px-4 text-[var(--muted)]">
                    —
                  </td>
                  <td className="px-4">
                    <StatusBadge status={sub.status} />
                  </td>
                  <td className="px-4">
                    <span className="flex gap-3">
                      {editable && !archived && (
                        <button
                          type="button"
                          aria-label={`Archive ${sub.name}`}
                          onClick={() => onArchive(sub.id)}
                        >
                          <Archive size={14} />
                        </button>
                      )}
                      <Link
                        href={`${basePath}/subcontractors/${sub.id}`}
                        aria-label={`Open ${sub.name}`}
                      >
                        <ArrowRight size={14} />
                      </Link>
                    </span>
                  </td>
                </tr>
            ))}
          </tbody>
        </table>
        {companies.length === 0 && (
          <EmptyState
            className="m-4"
            title={
              recordsStatus === "loading"
                ? "Loading subcontractors"
                : recordsStatus === "ready"
                  ? "No subcontractors found"
                  : "No records to show"
            }
          />
        )}
      </div>
    </>
  );
}
