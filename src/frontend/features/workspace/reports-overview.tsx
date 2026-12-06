"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { ChevronDown, Download, SlidersHorizontal } from "lucide-react";
import {
  EvidenceStatusBadge,
  PageHeading,
  PaginationBar,
  SearchField,
  documentPanel,
  exportCsv,
  formatDocumentDate,
  libraryFilters,
  useIndustryLabels,
  type LibraryFilter,
} from "@/frontend/features/workspace/documents-overview";
import { SectionHeader } from "@/frontend/features/workspace/expiry-calendar";
import { listEvidenceLibrary, type EvidenceLibraryRecord } from "@/frontend/services/documents";
import { cn } from "@/shared/utils/cn";

const dayMs = 86_400_000;
const columns =
  "grid grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)_minmax(0,0.8fr)_minmax(0,0.9fr)_minmax(0,0.9fr)_minmax(0,0.9fr)] gap-3 px-4";
const columnHead =
  "text-muted text-[9px] leading-[13.5px] font-semibold tracking-[1.08px] uppercase";
const submittedOptions = [
  { value: "any", label: "Any submitted date" },
  { value: "7", label: "Last 7 days" },
  { value: "30", label: "Last 30 days" },
  { value: "90", label: "Last 90 days" },
];

function ReportSelect({
  label,
  value,
  onChange,
  options,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  options: { value: string; label: string }[];
}) {
  return (
    <label className="block min-w-0">
      <span className="text-muted block pb-1 text-[9px] leading-[13.5px] font-semibold tracking-[1.08px] uppercase">
        {label}
      </span>
      <span className="relative block">
        <select
          value={value}
          onChange={(event) => onChange(event.target.value)}
          className="border-foreground/10 bg-foreground/[0.04] text-foreground focus:border-accent h-[40.667px] w-full appearance-none rounded-xl border-[0.667px] pr-8 pl-[18px] text-[14px] outline-none"
        >
          {options.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
        <ChevronDown
          size={14}
          aria-hidden="true"
          className="text-foreground pointer-events-none absolute top-1/2 right-3 -translate-y-1/2"
        />
      </span>
    </label>
  );
}

function CountCard({ label, value, tone }: { label: string; value: number; tone: string }) {
  return (
    <div className={cn(documentPanel, "p-3.5")}>
      <p className="text-muted text-[9px] leading-[13.5px] tracking-[0.45px] uppercase">{label}</p>
      <p className={cn("pt-1 text-[24px] leading-8 font-semibold", tone)}>{value}</p>
    </div>
  );
}

export function ReportsOverview({
  organizationId,
  basePath,
}: {
  organizationId: string;
  basePath: string;
}) {
  const industries = useIndustryLabels();
  const [records, setRecords] = useState<EvidenceLibraryRecord[]>([]);
  const [state, setState] = useState<"loading" | "error" | "ready">("loading");
  const [query, setQuery] = useState("");
  const [subcontractor, setSubcontractor] = useState("all");
  const [worker, setWorker] = useState("all");
  const [industry, setIndustry] = useState("all");
  const [status, setStatus] = useState<LibraryFilter>("all");
  const [submitted, setSubmitted] = useState("any");
  const [page, setPage] = useState(1);
  const [perPage, setPerPage] = useState(10);
  const [now] = useState(() => Date.now());

  useEffect(() => {
    let active = true;
    listEvidenceLibrary(organizationId)
      .then((result) => {
        if (!active) return;
        setRecords(result.documents);
        setState("ready");
      })
      .catch(() => {
        if (active) setState("error");
      });
    return () => {
      active = false;
    };
  }, [organizationId]);

  const subcontractorOptions = useMemo(
    () =>
      [...new Map(records.map((item) => [item.subcontractorId, item.subcontractorName]))]
        .map(([value, label]) => ({ value, label }))
        .sort((a, b) => a.label.localeCompare(b.label)),
    [records],
  );
  const workerOptions = useMemo(
    () =>
      [
        ...new Map(
          records
            .filter(
              (item) =>
                item.workerId &&
                (subcontractor === "all" || item.subcontractorId === subcontractor),
            )
            .map((item) => [item.workerId!, item.workerName ?? "Unknown worker"]),
        ),
      ]
        .map(([value, label]) => ({ value, label }))
        .sort((a, b) => a.label.localeCompare(b.label)),
    [records, subcontractor],
  );

  const term = query.trim().toLowerCase();
  const visible = records.filter((item) => {
    if (subcontractor !== "all" && item.subcontractorId !== subcontractor) return false;
    if (worker !== "all" && item.workerId !== worker) return false;
    if (industry !== "all" && item.industry !== industry) return false;
    if (status !== "all" && item.status !== status) return false;
    if (submitted !== "any") {
      if (!item.submittedAt) return false;
      if (now - new Date(item.submittedAt).getTime() > Number(submitted) * dayMs) return false;
    }
    if (!term) return true;
    return [item.requirementName, item.fileName, item.subcontractorName, item.workerName]
      .filter(Boolean)
      .some((value) => value!.toLowerCase().includes(term));
  });
  const count = (...statuses: EvidenceLibraryRecord["status"][]) =>
    visible.filter((item) => statuses.includes(item.status)).length;
  const pages = Math.max(1, Math.ceil(visible.length / perPage));
  const current = Math.min(page, pages);
  const shown = visible.slice((current - 1) * perPage, current * perPage);

  function update<T>(setter: (value: T) => void) {
    return (value: T) => {
      setter(value);
      setPage(1);
    };
  }

  return (
    <>
      <PageHeading
        eyebrow="Evidence reporting"
        title="Reports"
        description="Filter evidence by subcontractor, worker, trade, status and date. Totals match the rows shown."
        action={
          <button
            type="button"
            disabled={state !== "ready" || visible.length === 0}
            onClick={() => exportCsv(visible, industries.label)}
            className="bg-accent text-accent-foreground inline-flex h-10 items-center gap-2 rounded-xl px-4 text-[14px] leading-5 font-semibold shadow-[0_0_0_1px_rgb(112_240_0/0.25)] disabled:opacity-50"
          >
            <Download size={16} aria-hidden="true" /> Export CSV
          </button>
        }
      />

      <section className={cn(documentPanel, "mt-4")}>
        <SectionHeader
          title="Report filters"
          note="All totals below reflect the current filter selection"
          icon={SlidersHorizontal}
        />
        <div className="grid gap-2.5 px-5 pb-5 sm:grid-cols-3">
          <div className="flex sm:col-span-3">
            <SearchField
              label="Search report"
              value={query}
              onChange={update(setQuery)}
              placeholder="Search document or owner"
            />
          </div>
          <ReportSelect
            label="Subcontractor"
            value={subcontractor}
            onChange={(value) => {
              setSubcontractor(value);
              setWorker("all");
              setPage(1);
            }}
            options={[{ value: "all", label: "All subcontractors" }, ...subcontractorOptions]}
          />
          <ReportSelect
            label="Worker"
            value={worker}
            onChange={update(setWorker)}
            options={[{ value: "all", label: "All workers" }, ...workerOptions]}
          />
          <ReportSelect
            label="Trade"
            value={industry}
            onChange={update(setIndustry)}
            options={[{ value: "all", label: "All Trades" }, ...industries.options]}
          />
          <ReportSelect
            label="Document status"
            value={status}
            onChange={update((value: string) => setStatus(value as LibraryFilter))}
            options={libraryFilters}
          />
          <ReportSelect
            label="Submitted date"
            value={submitted}
            onChange={update(setSubmitted)}
            options={submittedOptions}
          />
        </div>
      </section>

      <div className="grid gap-2.5 pt-4 sm:grid-cols-3 xl:grid-cols-5">
        <CountCard label="Documents in report" value={visible.length} tone="text-foreground" />
        <CountCard label="Accepted" value={count("accepted", "expiring")} tone="text-accent" />
        <CountCard label="Awaiting review" value={count("awaiting_review")} tone="text-[#e8b23a]" />
        <CountCard
          label="Missing / requested"
          value={count("missing", "requested")}
          tone="text-[#e8b23a]"
        />
        <CountCard label="Expired" value={count("expired")} tone="text-[#f0736b]" />
      </div>

      <div className={cn(documentPanel, "mt-4 overflow-x-auto")}>
        <div className="min-w-[760px]">
          <div className={cn(columns, "border-foreground/[0.06] border-b-[0.667px] py-2.5")}>
            {["Document", "Owner", "Trade", "Status", "Submitted", "Expiry"].map((heading) => (
              <span key={heading} className={columnHead}>
                {heading}
              </span>
            ))}
          </div>
          {state !== "ready" || !shown.length ? (
            <p
              role={state === "error" ? "alert" : "status"}
              className="text-muted px-4 py-10 text-center text-[12px] leading-[18px]"
            >
              {state === "loading"
                ? "Loading report…"
                : state === "error"
                  ? "The report could not be loaded. Refresh the page to try again."
                  : "No documents match these filters."}
            </p>
          ) : (
            <ul aria-label="Report rows">
              {shown.map((item) => (
                <li
                  key={item.key}
                  className={cn(
                    columns,
                    "border-foreground/[0.04] items-center border-b-[0.667px] py-3",
                  )}
                >
                  {item.documentId ? (
                    <Link
                      href={`${basePath}/documents/${item.documentId}`}
                      className="text-foreground hover:text-accent truncate text-[11px] leading-[16.5px] font-medium"
                    >
                      {item.requirementName}
                    </Link>
                  ) : (
                    <span className="text-foreground truncate text-[11px] leading-[16.5px] font-medium">
                      {item.requirementName}
                    </span>
                  )}
                  <span className="text-muted truncate text-[10px] leading-[15px]">
                    {item.workerName ?? item.subcontractorName}
                  </span>
                  <span className="text-muted truncate text-[10px] leading-[15px]">
                    {industries.label(item.industry)}
                  </span>
                  <span>
                    <EvidenceStatusBadge status={item.status} />
                  </span>
                  <span className="text-muted text-[10px] leading-[15px]">
                    {formatDocumentDate(item.submittedAt)}
                  </span>
                  <span className="text-muted text-[10px] leading-[15px]">
                    {item.noExpiry ? "No expiry" : formatDocumentDate(item.expiryDate)}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
      {state === "ready" && visible.length > 0 && (
        <PaginationBar
          total={visible.length}
          page={current}
          perPage={perPage}
          onPage={setPage}
          onPerPage={update(setPerPage)}
        />
      )}
    </>
  );
}
