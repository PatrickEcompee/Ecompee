"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowUpRight,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ClipboardCheck,
  Clock3,
  Download,
  Search,
  SlidersHorizontal,
  Timer,
  UsersRound,
  type LucideIcon,
} from "lucide-react";
import { EmptyState } from "@/frontend/components/shared/empty-state";
import { useWorkspaceState } from "@/frontend/features/workspace/workspace-state-provider";
import {
  listEvidenceLibrary,
  listReviewQueue,
  type EvidenceLibraryRecord,
  type EvidenceStatus,
  type ReviewQueueRecord,
  type ReviewQueueStats,
} from "@/frontend/services/documents";
import { cn } from "@/shared/utils/cn";

export const evidenceStatusLabel: Record<EvidenceStatus, string> = {
  missing: "Missing",
  requested: "Requested",
  awaiting_review: "Awaiting Review",
  accepted: "Accepted",
  rejected: "Rejected",
  expiring: "Expiring",
  expired: "Expired",
};

const statusStyle: Record<EvidenceStatus, { badge: string; dot: string }> = {
  missing: {
    badge: "border-[#8fa3b5]/[0.32] bg-[#8fa3b5]/[0.14] text-[#8fa3b5]",
    dot: "bg-[#8fa3b5]",
  },
  requested: {
    badge: "border-[#9fb2c4]/[0.28] bg-[#9fb2c4]/[0.12] text-[#9fb2c4]",
    dot: "bg-[#9fb2c4]",
  },
  awaiting_review: {
    badge: "border-[#e8b23a]/[0.32] bg-[#e8b23a]/[0.13] text-[#e8b23a]",
    dot: "bg-[#e8b23a]",
  },
  accepted: { badge: "border-accent/30 bg-accent/[0.12] text-accent", dot: "bg-accent" },
  rejected: {
    badge: "border-[#f0736b]/30 bg-[#f0736b]/[0.12] text-[#f0736b]",
    dot: "bg-[#f0736b]",
  },
  expiring: {
    badge: "border-[#e8b23a]/[0.32] bg-[#e8b23a]/[0.13] text-[#e8b23a]",
    dot: "bg-[#e8b23a]",
  },
  expired: {
    badge: "border-[#f0736b]/30 bg-[#f0736b]/[0.12] text-[#f0736b]",
    dot: "bg-[#f0736b]",
  },
};

export function EvidenceStatusBadge({ status }: { status: EvidenceStatus }) {
  return (
    <span
      className={cn(
        "inline-flex h-[23.833px] shrink-0 items-center gap-1.5 rounded-full border-[0.667px] px-[9px] text-[11px] leading-[16.5px] font-semibold tracking-[0.11px] whitespace-nowrap",
        statusStyle[status].badge,
      )}
    >
      <span aria-hidden="true" className={cn("size-[5px] rounded-full", statusStyle[status].dot)} />
      {evidenceStatusLabel[status]}
    </span>
  );
}

export const documentPanel =
  "border-foreground/[0.07] bg-surface rounded-2xl border-[0.667px] shadow-[inset_0_1px_0_0_rgb(255_255_255/0.03),0_12px_15px_rgb(0_0_0/0.16)]";
const filterLabel =
  "text-muted block text-[9px] leading-[13.5px] font-semibold tracking-[1.08px] uppercase";
const selectControl =
  "border-foreground/10 bg-foreground/[0.04] text-foreground focus:border-accent h-[32.667px] w-full appearance-none rounded-xl border-[0.667px] pr-7 pl-[18px] text-[11px] outline-none";
const columnHead =
  "text-muted text-[9px] leading-[13.5px] font-semibold tracking-[1.08px] uppercase";
const dayMs = 86_400_000;

export function formatDocumentDate(value: string | null) {
  if (!value) return "—";
  const date = /^\d{4}-\d{2}-\d{2}$/.test(value) ? new Date(`${value}T00:00:00Z`) : new Date(value);
  return date.toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "Europe/Dublin",
  });
}

export function PillGroup<T extends string>({
  label,
  options,
  value,
  onChange,
}: {
  label: string;
  options: { value: T; label: string }[];
  value: T;
  onChange: (value: T) => void;
}) {
  return (
    <div className="flex gap-2 pt-3">
      <SlidersHorizontal size={14} aria-hidden="true" className="text-muted mt-1.5 shrink-0" />
      <div className="min-w-0">
        <p className={filterLabel}>{label}</p>
        <div role="group" aria-label={label} className="flex flex-wrap gap-1.5 pt-1">
          {options.map((option) => {
            const active = option.value === value;
            return (
              <button
                key={option.value}
                type="button"
                aria-pressed={active}
                onClick={() => onChange(option.value)}
                className={cn(
                  "h-7 rounded-full border-[0.667px] px-2.5 text-[10px] leading-[15px] font-semibold",
                  active
                    ? "border-accent bg-accent text-accent-foreground"
                    : "border-foreground/[0.07] bg-foreground/[0.03] text-muted hover:text-foreground",
                )}
              >
                {option.label}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}

function SelectFilter({
  label,
  value,
  onChange,
  options,
  className,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  options: { value: string; label: string }[];
  className: string;
}) {
  return (
    <label className={cn("shrink-0", className)}>
      <span className={cn(filterLabel, "pb-1")}>{label}</span>
      <span className="relative block">
        <select
          value={value}
          onChange={(event) => onChange(event.target.value)}
          className={selectControl}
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
          className="text-foreground pointer-events-none absolute top-1/2 right-2.5 -translate-y-1/2"
        />
      </span>
    </label>
  );
}

export function SearchField({
  label,
  value,
  onChange,
  placeholder,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  placeholder: string;
}) {
  return (
    <label className="min-w-[220px] flex-1">
      <span className={filterLabel}>Search</span>
      <span className="relative mt-1 block">
        <Search
          size={14}
          aria-hidden="true"
          className="text-muted absolute top-1/2 left-3 -translate-y-1/2"
        />
        <input
          aria-label={label}
          value={value}
          onChange={(event) => onChange(event.target.value)}
          placeholder={placeholder}
          className="border-foreground/10 bg-foreground/[0.04] text-foreground placeholder:text-foreground/35 focus:border-accent h-[41.333px] w-full rounded-xl border-[0.667px] pr-3.5 pl-9 text-[14px] outline-none"
        />
      </span>
    </label>
  );
}

function pageWindow(page: number, pages: number) {
  const size = Math.min(7, pages);
  const start = Math.min(Math.max(1, page - 3), pages - size + 1);
  return Array.from({ length: size }, (_, index) => start + index);
}

export function PaginationBar({
  total,
  page,
  perPage,
  onPage,
  onPerPage,
  noun = "documents",
}: {
  noun?: string;
  total: number;
  page: number;
  perPage: number;
  onPage: (page: number) => void;
  onPerPage: (value: number) => void;
}) {
  const pages = Math.max(1, Math.ceil(total / perPage));
  const first = total ? (page - 1) * perPage + 1 : 0;
  const last = Math.min(page * perPage, total);
  const pageButton =
    "border-foreground/[0.08] bg-foreground/[0.04] text-foreground/70 hover:text-foreground flex h-8 min-w-8 items-center justify-center rounded-2xl border-[0.667px] px-2 text-[10px] leading-[15px] font-semibold disabled:pointer-events-none disabled:opacity-35";
  return (
    <nav
      aria-label="Pagination"
      className="border-foreground/[0.06] mt-4 flex flex-wrap items-center justify-between gap-3 border-t-[0.667px] pt-3"
    >
      <p className="text-muted text-[10px] leading-[15px]">
        Showing{" "}
        <span className="text-foreground/80 font-semibold">
          {first}–{last}
        </span>{" "}
        of {total} {noun}
      </p>
      <div className="flex flex-wrap items-center gap-2">
        <label className="text-muted flex items-center gap-1.5 text-[10px] leading-[15px]">
          Per page
          <span className="relative">
            <select
              value={perPage}
              onChange={(event) => onPerPage(Number(event.target.value))}
              className="border-foreground/10 bg-foreground/[0.04] text-foreground h-8 appearance-none rounded-xl border-[0.667px] pr-6 pl-3 text-[10px] outline-none"
            >
              {[10, 25, 50].map((value) => (
                <option key={value} value={value}>
                  {value}
                </option>
              ))}
            </select>
            <ChevronDown
              size={12}
              aria-hidden="true"
              className="text-foreground pointer-events-none absolute top-1/2 right-1.5 -translate-y-1/2"
            />
          </span>
        </label>
        <div className="flex items-center gap-1">
          <button
            type="button"
            disabled={page <= 1}
            onClick={() => onPage(page - 1)}
            className={cn(pageButton, "gap-1 px-2.5")}
          >
            <ChevronLeft size={14} aria-hidden="true" /> Previous
          </button>
          {pageWindow(page, pages).map((value) => (
            <button
              key={value}
              type="button"
              aria-current={value === page ? "page" : undefined}
              onClick={() => onPage(value)}
              className={cn(
                pageButton,
                value === page && "border-accent bg-accent text-accent-foreground",
              )}
            >
              {value}
            </button>
          ))}
          <button
            type="button"
            disabled={page >= pages}
            onClick={() => onPage(page + 1)}
            className={cn(pageButton, "gap-1 px-2.5")}
          >
            Next <ChevronRight size={14} aria-hidden="true" />
          </button>
        </div>
      </div>
    </nav>
  );
}

export function PageHeading({
  eyebrow,
  title,
  description,
  action,
}: {
  eyebrow: string;
  title: string;
  description: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-4">
      <div className="max-w-[672px]">
        <p className="text-muted text-[11px] leading-[16.5px] font-semibold tracking-[1.54px] uppercase">
          {eyebrow}
        </p>
        <h1 className="text-foreground pt-2 font-[family-name:var(--font-display)] text-[30px] leading-[37.5px] font-semibold tracking-[-0.75px]">
          {title}
        </h1>
        <p className="text-muted pt-1.5 text-[14px] leading-[22.75px]">{description}</p>
      </div>
      {action}
    </div>
  );
}

function LoadState({ state }: { state: "loading" | "error" | "empty" }) {
  const copy = {
    loading: "Loading documents…",
    error: "Documents could not be loaded. Refresh the page to try again.",
    empty: "No documents match these filters.",
  }[state];
  return (
    <p
      role={state === "error" ? "alert" : "status"}
      className="text-muted px-4 py-10 text-center text-[12px] leading-[18px]"
    >
      {copy}
    </p>
  );
}

export function useIndustryLabels() {
  const { state } = useWorkspaceState();
  const labels = new Map(state.industries.map((item) => [item.value, item.label]));
  return {
    options: state.industries,
    label: (value: string) => labels.get(value) ?? value,
  };
}

function csvCell(value: string) {
  const safe = /^[=+\-@\t\r]/.test(value) ? `'${value}` : value;
  return `"${safe.replace(/"/g, '""')}"`;
}

export function exportCsv(
  records: EvidenceLibraryRecord[],
  industryLabel: (value: string) => string,
) {
  const rows = [
    ["Document", "File", "Subcontractor", "Worker", "Industry", "Status", "Submitted", "Expiry"],
    ...records.map((record) => [
      record.requirementName,
      record.fileName ?? "",
      record.subcontractorName,
      record.workerName ?? "",
      industryLabel(record.industry),
      evidenceStatusLabel[record.status],
      record.submittedAt ? formatDocumentDate(record.submittedAt) : "",
      record.noExpiry
        ? "No expiry"
        : record.expiryDate
          ? formatDocumentDate(record.expiryDate)
          : "",
    ]),
  ];
  const blob = new Blob([rows.map((row) => row.map(csvCell).join(",")).join("\r\n")], {
    type: "text/csv;charset=utf-8",
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = "ecompee-documents.csv";
  link.click();
  URL.revokeObjectURL(url);
}

export type LibraryFilter = "all" | EvidenceStatus;

export const libraryFilters: { value: LibraryFilter; label: string }[] = [
  { value: "all", label: "All statuses" },
  { value: "missing", label: "Missing" },
  { value: "requested", label: "Requested" },
  { value: "awaiting_review", label: "Awaiting Review" },
  { value: "accepted", label: "Accepted" },
  { value: "rejected", label: "Rejected" },
  { value: "expiring", label: "Expiring" },
  { value: "expired", label: "Expired" },
];

const libraryColumns =
  "grid grid-cols-[minmax(0,1.7fr)_minmax(0,1.1fr)_minmax(0,0.8fr)_minmax(0,1fr)_minmax(0,0.9fr)_minmax(0,0.9fr)_14px] gap-3 px-4";

function expiryText(record: EvidenceLibraryRecord, now: number) {
  if (record.noExpiry) return "No expiry";
  if (!record.expiryDate) return "—";
  if (record.status === "expiring") {
    const days = Math.max(
      0,
      Math.ceil((new Date(`${record.expiryDate}T23:59:59Z`).getTime() - now) / dayMs),
    );
    return `${days}d left`;
  }
  return formatDocumentDate(record.expiryDate);
}

function EvidenceLibrary({
  organizationId,
  basePath,
}: {
  organizationId: string;
  basePath: string;
}) {
  const industries = useIndustryLabels();
  const [records, setRecords] = useState<EvidenceLibraryRecord[]>([]);
  const [state, setState] = useState<"loading" | "ready" | "error">("loading");
  const [query, setQuery] = useState("");
  const [industry, setIndustry] = useState("all");
  const [owner, setOwner] = useState<"all" | "company" | "worker">("all");
  const [filter, setFilter] = useState<LibraryFilter>("all");
  const [page, setPage] = useState(1);
  const [perPage, setPerPage] = useState(10);
  const [now, setNow] = useState(0);

  useEffect(() => {
    let active = true;
    listEvidenceLibrary(organizationId)
      .then((result) => {
        if (!active) return;
        setRecords(result.documents);
        setNow(Date.now());
        setState("ready");
      })
      .catch(() => {
        if (active) setState("error");
      });
    return () => {
      active = false;
    };
  }, [organizationId]);

  const needle = query.trim().toLowerCase();
  const visible = records.filter(
    (record) =>
      (filter === "all" || record.status === filter) &&
      (owner === "all" || record.ownerType === owner) &&
      (industry === "all" || record.industry === industry) &&
      (!needle ||
        [
          record.requirementName,
          record.fileName ?? "",
          record.subcontractorName,
          record.workerName ?? "",
        ]
          .join(" ")
          .toLowerCase()
          .includes(needle)),
  );
  const pages = Math.max(1, Math.ceil(visible.length / perPage));
  const current = Math.min(page, pages);
  const shown = visible.slice((current - 1) * perPage, current * perPage);
  const awaiting = records.filter((record) => record.status === "awaiting_review").length;

  function update<T>(setter: (value: T) => void) {
    return (value: T) => {
      setter(value);
      setPage(1);
    };
  }

  return (
    <>
      <PageHeading
        eyebrow="Evidence library"
        title="Documents"
        description="Every company and worker requirement, with review status and expiry in one place."
        action={
          <button
            type="button"
            disabled={!visible.length}
            onClick={() => exportCsv(visible, industries.label)}
            className="border-foreground/10 bg-foreground/[0.06] text-foreground hover:bg-foreground/10 flex h-10 items-center gap-2 rounded-xl border-[0.667px] px-4 text-[14px] leading-5 font-semibold disabled:opacity-50"
          >
            <Download size={16} aria-hidden="true" /> Export CSV
          </button>
        }
      />

      <div className={cn(documentPanel, "mt-4 p-3.5")}>
        <div className="flex flex-wrap items-end gap-2.5">
          <SearchField
            label="Search documents"
            value={query}
            onChange={update(setQuery)}
            placeholder="Search document, worker or subcontractor"
          />
          <SelectFilter
            label="Industry"
            value={industry}
            onChange={update(setIndustry)}
            className="w-[150px]"
            options={[{ value: "all", label: "All industries" }, ...industries.options]}
          />
          <div className="shrink-0">
            <p className={filterLabel}>Owner</p>
            <div
              role="group"
              aria-label="Owner"
              className="border-foreground/[0.07] bg-foreground/[0.03] mt-1 flex h-[38px] items-center gap-1 rounded-xl border-[0.667px] p-0.5"
            >
              {(
                [
                  ["all", "All"],
                  ["company", "Company"],
                  ["worker", "Worker"],
                ] as const
              ).map(([value, label]) => (
                <button
                  key={value}
                  type="button"
                  aria-pressed={owner === value}
                  onClick={() => update(setOwner)(value)}
                  className={cn(
                    "h-7 rounded-2xl px-2.5 text-[10px] leading-[15px] font-semibold",
                    owner === value
                      ? "bg-accent text-accent-foreground"
                      : "text-muted hover:text-foreground",
                  )}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>
        </div>
        <PillGroup
          label="Review status"
          options={libraryFilters}
          value={filter}
          onChange={update(setFilter)}
        />
      </div>

      <p className="text-muted pt-4 text-[11px] leading-[16.5px]">
        <span className="text-foreground font-semibold">{records.length}</span> documents ·{" "}
        <span className="text-accent">{awaiting}</span> awaiting review
      </p>

      <div className={cn(documentPanel, "mt-4 overflow-x-auto")}>
        <div className="min-w-[860px]">
          <div className={cn(libraryColumns, "border-foreground/[0.06] border-b-[0.667px] py-2.5")}>
            {["Document", "Owner", "Type", "Status", "Submitted", "Expiry"].map((heading) => (
              <span key={heading} className={columnHead}>
                {heading}
              </span>
            ))}
            <span aria-hidden="true" />
          </div>
          {state !== "ready" ? (
            <LoadState state={state} />
          ) : shown.length ? (
            <ul aria-label="Documents">
              {shown.map((record) => {
                const content = (
                  <>
                    <span className="min-w-0">
                      <span className="text-foreground block truncate text-[12px] leading-[18px] font-medium">
                        {record.requirementName}
                      </span>
                      <span className="text-muted block truncate text-[10px] leading-[15px]">
                        {record.fileName ?? "No file submitted"}
                      </span>
                    </span>
                    <span className="min-w-0">
                      <span className="text-foreground/80 block truncate text-[11px] leading-[16.5px]">
                        {record.workerName ?? record.subcontractorName}
                      </span>
                      <span className="text-muted block truncate text-[10px] leading-[15px]">
                        {record.ownerType === "worker"
                          ? `Worker · ${industries.label(record.industry)}`
                          : "Company evidence"}
                      </span>
                    </span>
                    <span className="text-muted truncate text-[10px] leading-[15px]">
                      {record.ownerType === "worker" ? "Worker document" : "Company document"}
                    </span>
                    <span>
                      <EvidenceStatusBadge status={record.status} />
                    </span>
                    <span className="text-muted text-[10px] leading-[15px]">
                      {formatDocumentDate(record.submittedAt)}
                    </span>
                    <span className="text-muted text-[10px] leading-[15px]">
                      {expiryText(record, now)}
                    </span>
                    {record.documentId ? (
                      <ArrowUpRight size={14} aria-hidden="true" className="text-muted" />
                    ) : (
                      <span aria-hidden="true" />
                    )}
                  </>
                );
                const row = cn(
                  libraryColumns,
                  "border-foreground/[0.04] items-center border-b-[0.667px] py-3 last:border-b-0",
                );
                return (
                  <li key={record.key}>
                    {record.documentId ? (
                      <Link
                        href={`${basePath}/documents/${record.documentId}`}
                        className={cn(row, "hover:bg-foreground/[0.02]")}
                      >
                        {content}
                      </Link>
                    ) : (
                      <div className={row}>{content}</div>
                    )}
                  </li>
                );
              })}
            </ul>
          ) : (
            <LoadState state="empty" />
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

type DecisionFilter = "awaiting_review" | "accepted" | "rejected" | "all";

const decisionFilters: { value: DecisionFilter; label: string }[] = [
  { value: "awaiting_review", label: "Awaiting Review" },
  { value: "accepted", label: "Accepted" },
  { value: "rejected", label: "Rejected" },
  { value: "all", label: "All decisions" },
];

const queueColumns =
  "grid grid-cols-[minmax(0,1.9fr)_minmax(0,1.25fr)_minmax(0,0.9fr)_minmax(0,0.8fr)_minmax(0,1fr)_14px] gap-3 px-4";

export function StatCard({
  label,
  value,
  unit,
  note,
  icon: Icon,
  highlight,
}: {
  label: string;
  value: number;
  unit?: string;
  note: string;
  icon: LucideIcon;
  highlight?: boolean;
}) {
  return (
    <div
      className={cn(
        "relative flex min-h-[132px] flex-col overflow-hidden rounded-2xl border-[0.667px] p-4",
        highlight ? "border-accent/30 bg-accent/[0.07]" : "border-foreground/[0.07] bg-surface",
      )}
    >
      {highlight && (
        <span
          aria-hidden="true"
          className="via-accent/70 absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent to-transparent"
        />
      )}
      <div className="flex items-start justify-between gap-2">
        <p className="text-muted text-[11px] leading-[13.75px] font-semibold tracking-[1.43px] uppercase">
          {label}
        </p>
        <span
          className={cn(
            "flex size-8 shrink-0 items-center justify-center rounded-xl",
            highlight ? "bg-accent text-accent-foreground" : "bg-foreground/[0.06] text-accent",
          )}
        >
          <Icon size={16} aria-hidden="true" />
        </span>
      </div>
      <p className="text-foreground mt-auto pt-4 text-[30px] leading-[30px] font-semibold tracking-[-0.75px]">
        {value}
        {unit && <span className="text-muted pl-1 text-[14px] leading-5 font-medium">{unit}</span>}
      </p>
      <p className="text-muted pt-2 text-[11px] leading-[16.5px]">{note}</p>
    </div>
  );
}

function ageDays(record: ReviewQueueRecord, now: number) {
  return record.submittedAt
    ? Math.max(0, Math.floor((now - new Date(record.submittedAt).getTime()) / dayMs))
    : 0;
}

function ReviewQueue({ organizationId, basePath }: { organizationId: string; basePath: string }) {
  const industries = useIndustryLabels();
  const [records, setRecords] = useState<ReviewQueueRecord[]>([]);
  const [stats, setStats] = useState<ReviewQueueStats | null>(null);
  const [state, setState] = useState<"loading" | "ready" | "error">("loading");
  const [query, setQuery] = useState("");
  const [industry, setIndustry] = useState("all");
  const [minAge, setMinAge] = useState("0");
  const [filter, setFilter] = useState<DecisionFilter>("awaiting_review");
  const [page, setPage] = useState(1);
  const [perPage, setPerPage] = useState(10);
  const [now, setNow] = useState(0);

  useEffect(() => {
    let active = true;
    listReviewQueue(organizationId)
      .then((result) => {
        if (!active) return;
        setRecords(result.documents);
        setStats(result.stats);
        setNow(Date.now());
        setState("ready");
      })
      .catch(() => {
        if (active) setState("error");
      });
    return () => {
      active = false;
    };
  }, [organizationId]);

  const needle = query.trim().toLowerCase();
  const visible = records
    .filter(
      (record) =>
        (filter === "all" || record.status === filter) &&
        (industry === "all" || record.industry === industry) &&
        ageDays(record, now) >= Number(minAge) &&
        (!needle ||
          [record.requirementName, record.subcontractorName, record.workerName ?? ""]
            .join(" ")
            .toLowerCase()
            .includes(needle)),
    )
    .sort((left, right) =>
      filter === "awaiting_review"
        ? (left.submittedAt ?? "").localeCompare(right.submittedAt ?? "")
        : (right.submittedAt ?? "").localeCompare(left.submittedAt ?? ""),
    );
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
        eyebrow="Human decisions only"
        title="Review Queue"
        description="Every uploaded document waits here until a reviewer accepts or rejects it. A successful upload never means accepted."
      />

      <div className="grid gap-3 pt-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          highlight
          label="Awaiting review"
          value={stats?.awaitingReview ?? 0}
          note="Current queue"
          icon={ClipboardCheck}
        />
        <StatCard
          label="Submitted today"
          value={stats?.submittedToday ?? 0}
          note="New evidence today"
          icon={Clock3}
        />
        <StatCard
          label="Oldest in queue"
          value={stats?.oldestInQueueDays ?? 0}
          unit={stats?.oldestInQueueDays === 1 ? "day" : "days"}
          note="Target is 3 working days"
          icon={Timer}
        />
        <StatCard
          label="Active reviewers"
          value={stats?.activeReviewers ?? 0}
          note="With review access"
          icon={UsersRound}
        />
      </div>

      <div className={cn(documentPanel, "mt-4 p-3.5")}>
        <div className="flex flex-wrap items-end gap-2.5">
          <SearchField
            label="Search review queue"
            value={query}
            onChange={update(setQuery)}
            placeholder="Search document, subcontractor or worker"
          />
          <SelectFilter
            label="Industry"
            value={industry}
            onChange={update(setIndustry)}
            className="w-[150px]"
            options={[{ value: "all", label: "All industries" }, ...industries.options]}
          />
          <SelectFilter
            label="Time in queue"
            value={minAge}
            onChange={update(setMinAge)}
            className="w-[102px]"
            options={[
              { value: "0", label: "Any age" },
              { value: "1", label: "1+ days" },
              { value: "3", label: "3+ days" },
              { value: "7", label: "7+ days" },
            ]}
          />
        </div>
        <PillGroup
          label="Decision"
          options={decisionFilters}
          value={filter}
          onChange={update(setFilter)}
        />
      </div>

      <div className={cn(documentPanel, "mt-4 overflow-x-auto")}>
        <div className="min-w-[760px]">
          <div className={cn(queueColumns, "border-foreground/[0.06] border-b-[0.667px] py-2.5")}>
            {["Document", "Subcontractor / Owner", "Status", "Age", "Submitted"].map((heading) => (
              <span key={heading} className={columnHead}>
                {heading}
              </span>
            ))}
            <span aria-hidden="true" />
          </div>
          {state !== "ready" ? (
            <LoadState state={state} />
          ) : shown.length ? (
            <ul aria-label="Review queue">
              {shown.map((record) => {
                const age = ageDays(record, now);
                return (
                  <li key={record.documentId}>
                    <Link
                      href={`${basePath}/documents/${record.documentId}`}
                      className={cn(
                        queueColumns,
                        "border-foreground/[0.04] hover:bg-foreground/[0.02] items-center border-b-[0.667px] py-3",
                      )}
                    >
                      <span className="min-w-0">
                        <span className="text-foreground block truncate text-[12px] leading-[18px] font-medium">
                          {record.workerName
                            ? `${record.requirementName} – ${record.workerName}`
                            : record.requirementName}
                        </span>
                        <span className="text-muted block truncate text-[10px] leading-[15px]">
                          {industries.label(record.industry)}
                        </span>
                      </span>
                      <span className="min-w-0">
                        <span className="text-foreground/80 block truncate text-[11px] leading-[16.5px]">
                          {record.subcontractorName}
                        </span>
                        <span className="text-muted block truncate text-[10px] leading-[15px]">
                          {record.workerName ?? "Company evidence"}
                        </span>
                      </span>
                      <span>
                        <EvidenceStatusBadge status={record.status} />
                      </span>
                      <span
                        className={cn(
                          "text-[11px] leading-[16.5px]",
                          record.status !== "awaiting_review"
                            ? "text-muted"
                            : age >= 6
                              ? "text-[#f0736b]"
                              : age >= 4
                                ? "text-[#e8b23a]"
                                : "text-muted",
                        )}
                      >
                        {age}d
                      </span>
                      <span className="text-muted text-[10px] leading-[15px]">
                        {formatDocumentDate(record.submittedAt)}
                      </span>
                      <ArrowUpRight size={14} aria-hidden="true" className="text-muted" />
                    </Link>
                  </li>
                );
              })}
            </ul>
          ) : (
            <LoadState state="empty" />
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

export function DocumentsOverview({
  organizationId,
  basePath,
  review,
}: {
  organizationId: string;
  basePath: string;
  review: boolean;
}) {
  return review ? (
    <ReviewQueue organizationId={organizationId} basePath={basePath} />
  ) : (
    <EvidenceLibrary organizationId={organizationId} basePath={basePath} />
  );
}

export function OwnerEvidenceList({
  organizationId,
  basePath,
  subcontractorId,
  workerId,
  emptyTitle,
  emptyDescription,
}: {
  organizationId: string;
  basePath: string;
  subcontractorId: string;
  workerId?: string;
  emptyTitle: string;
  emptyDescription: string;
}) {
  const [records, setRecords] = useState<EvidenceLibraryRecord[] | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let active = true;
    listEvidenceLibrary(organizationId)
      .then((result) => {
        if (active) setRecords(result.documents);
      })
      .catch(() => {
        if (active) setFailed(true);
      });
    return () => {
      active = false;
    };
  }, [organizationId]);

  if (failed)
    return (
      <p role="alert" className="text-muted mt-3 text-[12px] leading-[18px]">
        Documents could not be loaded. Refresh the page to try again.
      </p>
    );
  if (!records)
    return (
      <p role="status" className="text-muted mt-3 text-[12px] leading-[18px]">
        Loading documents…
      </p>
    );
  const owned = records.filter((record) =>
    workerId
      ? record.workerId === workerId
      : record.subcontractorId === subcontractorId && record.ownerType === "company",
  );
  if (!owned.length)
    return <EmptyState className="mt-3" title={emptyTitle} description={emptyDescription} />;
  return (
    <ul aria-label="Evidence" className="divide-foreground/[0.06] mt-3 divide-y-[0.667px]">
      {owned.map((record) => {
        const content = (
          <>
            <span className="min-w-0">
              <span className="text-foreground block truncate text-[12px] leading-[18px] font-medium">
                {record.requirementName}
              </span>
              <span className="text-muted block truncate text-[10px] leading-[15px]">
                {record.noExpiry
                  ? "No expiry"
                  : record.expiryDate
                    ? `Expires ${formatDocumentDate(record.expiryDate)}`
                    : (record.fileName ?? "No file submitted")}
              </span>
            </span>
            <EvidenceStatusBadge status={record.status} />
          </>
        );
        return (
          <li key={record.key}>
            {record.documentId ? (
              <Link
                href={`${basePath}/documents/${record.documentId}`}
                className="hover:bg-foreground/[0.02] flex items-center justify-between gap-3 py-2.5"
              >
                {content}
              </Link>
            ) : (
              <div className="flex items-center justify-between gap-3 py-2.5">{content}</div>
            )}
          </li>
        );
      })}
    </ul>
  );
}
