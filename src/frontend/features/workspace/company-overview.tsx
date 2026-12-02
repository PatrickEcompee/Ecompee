"use client";

import Link from "next/link";
import {
  Activity,
  ArrowRight,
  Building2,
  CalendarClock,
  ClipboardCheck,
  FileWarning,
  Plus,
} from "lucide-react";
import { EmptyState } from "@/frontend/components/shared/empty-state";
import { useMockWorkspace } from "@/frontend/features/workspace/workspace-state-provider";

const panel = "rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5";
const muted = "text-body-small leading-5 text-[var(--muted)]";
const emptyPanel = "mt-4 min-h-[150px] border-transparent bg-transparent";

function AcceptedGauge({
  percentage,
  accepted,
  total,
}: {
  percentage: number;
  accepted: number;
  total: number;
}) {
  const circumference = Math.PI * 60;
  const dashOffset = circumference * (1 - percentage / 100);

  return (
    <div
      className="relative mx-auto mt-5 h-36 w-44"
      role="img"
      aria-label={`${percentage}% of requirements accepted`}
    >
      <svg
        aria-hidden="true"
        className="absolute inset-x-2 top-0 h-[110px] w-40"
        viewBox="0 0 160 100"
        fill="none"
      >
        <path
          d="M 20 80 A 60 60 0 0 1 140 80"
          stroke="var(--border)"
          strokeWidth="12"
          strokeLinecap="round"
        />
        <path
          d="M 20 80 A 60 60 0 0 1 140 80"
          stroke="var(--accent)"
          strokeWidth="12"
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={dashOffset}
        />
      </svg>
      <div className="absolute inset-x-0 top-[54px] text-center">
        <strong className="font-display block text-4xl leading-none">{percentage}%</strong>
        <span className="text-metadata mt-2 block text-[var(--muted)]">
          {accepted} of {total} accepted
        </span>
      </div>
    </div>
  );
}

export function CompanyOverview({
  basePath,
  workspaceName,
  userName,
  recordsStatus = "ready",
  documentDataAvailable = true,
  onAdd,
}: {
  basePath: string;
  workspaceName?: string;
  userName?: string | null;
  recordsStatus?: "loading" | "ready" | "unavailable";
  documentDataAvailable?: boolean;
  onAdd: () => void;
}) {
  const { state } = useMockWorkspace();
  const docs = state.documents;
  const subs = state.subcontractors.filter((subcontractor) => subcontractor.status !== "Archived");
  const awaiting = docs.filter((document) => document.status === "Awaiting Review");
  const accepted = docs.filter((document) => document.status === "Accepted");
  const outstanding = docs.filter((document) => ["Missing", "Requested"].includes(document.status));
  const expiring = docs.filter((document) => ["Expiring", "Expired"].includes(document.status));
  const total = docs.length || 1;
  const percentage = docs.length ? Math.round((accepted.length * 100) / docs.length) : null;
  const statuses = [
    "Missing",
    "Requested",
    "Awaiting Review",
    "Accepted",
    "Rejected",
    "Expiring",
    "Expired",
    "Not Applicable",
  ];
  const attention = docs.filter((document) =>
    ["Missing", "Requested", "Expiring", "Expired", "Awaiting Review"].includes(document.status),
  );
  const metricData = [
    {
      label: "Total subcontractors",
      value: recordsStatus === "ready" ? subs.length : "-",
      detail: recordsStatus === "ready" ? `${state.workers.filter((worker) => worker.status === "Active").length} linked workers` : recordsStatus === "loading" ? "Loading workspace records" : "Workspace records unavailable",
      icon: Building2,
    },
    {
      label: "Outstanding requirements",
      value: documentDataAvailable ? outstanding.length : "-",
      detail: documentDataAvailable ? "Missing or requested evidence" : "Document data is not connected",
      icon: FileWarning,
    },
    {
      label: "Awaiting review",
      value: documentDataAvailable ? awaiting.length : "-",
      detail: documentDataAvailable ? "Submitted, not yet decided" : "Document data is not connected",
      icon: ClipboardCheck,
    },
    {
      label: "Expiring / expired",
      value: documentDataAvailable ? expiring.length : "-",
      detail: documentDataAvailable ? "Needs replacement or follow-up" : "Document data is not connected",
      icon: CalendarClock,
    },
  ];
  const stages = [
    ["Required", docs.length],
    ["Requested", docs.filter((document) => document.status !== "Missing").length],
    [
      "Received",
      docs.filter(
        (document) => !["Missing", "Requested", "Not Applicable"].includes(document.status),
      ).length,
    ],
    ["Awaiting review", awaiting.length],
    ["Accepted", accepted.length],
  ] as const;
  const trades = Array.from(new Set(subs.map((subcontractor) => subcontractor.trade))).slice(0, 5);

  return (
    <>
      <div className="workspace-page-heading">
        <div>
          <p className="eyebrow">{(workspaceName || "COMPANY WORKSPACE").toUpperCase()}</p>
          <h1>{userName ? `Welcome, ${userName}` : "Company dashboard"}</h1>
          <p>Here is what needs your attention today across subcontractor and worker evidence.</p>
        </div>
        <button
          type="button"
          onClick={onAdd}
          className="text-button inline-flex items-center gap-2 rounded-xl bg-[var(--accent)] px-4 py-3 text-[#061626]"
        >
          <Plus size={16} /> Add subcontractor
        </button>
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {metricData.map(({ label, value, detail, icon: Icon }, index) => (
          <div
            key={label}
            className={`${panel} min-h-[130px] ${index === 0 ? "border-[#275c18] bg-[#0d2827]" : ""}`}
          >
            <div className="flex items-start justify-between gap-2">
              <span className="text-metadata font-semibold tracking-[.12em] text-[var(--muted)] uppercase">
                {label}
              </span>
              <span
                className={`rounded-xl p-2 ${index === 0 ? "bg-[var(--accent)] text-[#061626]" : "bg-[var(--surface-raised)] text-[var(--accent)]"}`}
              >
                <Icon size={16} />
              </span>
            </div>
            <strong className="mt-3 block text-3xl">{value}</strong>
            <p className="text-body-small mt-2 text-[var(--muted)]">{detail}</p>
          </div>
        ))}
      </div>

      <div className="mt-4 grid gap-3 lg:grid-cols-[2fr_1fr]">
        <section className={panel}>
          <h2 className="text-card-title font-semibold">Document Request Flow</h2>
          <p className={`mt-2 ${muted}`}>
            Every assigned requirement, from requested to accepted. Counts include active
            subcontractors.
          </p>
          {docs.length === 0 ? (
            <EmptyState
              className={emptyPanel}
              description={documentDataAvailable ? "Document totals will appear when evidence is added to this workspace." : "Document records are not connected to this workspace yet."}
            />
          ) : (
            <>
              <div className="mt-4 space-y-3">
                {stages.map(([label, value], index) => (
                  <div
                    key={label}
                    className="text-body-small grid grid-cols-[92px_1fr] items-center gap-3"
                  >
                    <span className="text-[var(--muted)]">{label}</span>
                    <div className="h-7 overflow-hidden rounded-full bg-[var(--surface-raised)]">
                      <div
                        className={`text-metadata flex h-full items-center justify-end rounded-full pr-2 font-semibold text-[#061626] ${index === 4 ? "bg-[var(--accent)]" : "bg-[#4aa51a]"}`}
                        style={{ width: `${Math.max(value ? 12 : 0, (value * 100) / total)}%` }}
                      >
                        {value || ""}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
              <p className="text-metadata mt-4 border-t border-[var(--border)] pt-3 text-[var(--muted)]">
                Required ? Requested ? Received ? Review ? Accepted
              </p>
            </>
          )}
        </section>

        <section className={panel}>
          <h2 className="text-card-title font-semibold">Requirements Accepted</h2>
          <p className={`mt-2 ${muted}`}>
            Human-accepted evidence against every assigned requirement.
          </p>
          {percentage === null ? (
            <EmptyState
              className={emptyPanel}
              description={documentDataAvailable ? "Accepted evidence appears here after a reviewer makes a decision." : "Review status will appear after document records are connected."}
            />
          ) : (
            <AcceptedGauge percentage={percentage} accepted={accepted.length} total={docs.length} />
          )}
          <p className="text-metadata mt-6 text-center leading-4 text-[var(--muted)]">
            Evidence tracking only, not a legal-compliance score.
          </p>
        </section>
      </div>

      <div className="mt-4 grid gap-3 lg:grid-cols-3">
        <section className={panel}>
          <h2 className="text-card-title font-semibold">Documents by Status</h2>
          <p className={`mt-2 ${muted}`}>All tracked company and worker evidence</p>
          {docs.length === 0 ? (
            <EmptyState
              className={emptyPanel}
              description={documentDataAvailable ? "Status totals appear as documents are added." : "Document status data is not connected yet."}
            />
          ) : (
            <div className="mt-6 flex h-40 items-end justify-around gap-2">
              {statuses.map((status, index) => {
                const count = docs.filter((document) => document.status === status).length;
                return (
                  <div
                    key={status}
                    className="flex h-full flex-1 flex-col items-end justify-end gap-2"
                  >
                    <span
                      className="w-5 max-w-full rounded-t"
                      style={{
                        height: `${(count * 100) / total}%`,
                        minHeight: count ? 6 : 0,
                        backgroundColor:
                          index === 3 ? "#70f000" : index === 2 ? "#efb32d" : "#7791a7",
                      }}
                    />
                    <span className="text-caption h-10 text-center text-[var(--muted)]">
                      {status}
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        <section className={panel}>
          <h2 className="text-card-title font-semibold">Requirements by Trade</h2>
          <p className={`mt-2 ${muted}`}>Open requirements across active subcontractors</p>
          {trades.length === 0 ? (
            <EmptyState
              className={emptyPanel}
              description="Trade totals appear as subcontractors are added."
            />
          ) : (
            <div className="mt-6 space-y-4">
              {trades.map((trade) => {
                const count = subs.filter((subcontractor) => subcontractor.trade === trade).length;
                return (
                  <div
                    key={trade}
                    className="text-metadata grid grid-cols-[85px_1fr_20px] items-center gap-2"
                  >
                    <span className="text-[var(--muted)]">{trade}</span>
                    <span className="h-2 rounded-full bg-[var(--surface-raised)]">
                      <span
                        className="block h-full rounded-full bg-[var(--accent)]"
                        style={{ width: `${(count * 100) / Math.max(subs.length, 1)}%` }}
                      />
                    </span>
                    <span>{count}</span>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        <section className={panel}>
          <h2 className="text-card-title font-semibold">Uploads &amp; Review Decisions</h2>
          <p className={`mt-2 ${muted}`}>Recent requests, uploads and review decisions.</p>
          {state.activities.length === 0 ? (
            <EmptyState
              className={emptyPanel}
              description="Workspace activity will appear here as it is recorded."
            />
          ) : (
            <div className="mt-6 space-y-4">
              {state.activities.slice(0, 4).map((item) => (
                <div key={item.id} className="text-body-small flex gap-3">
                  <Activity size={15} className="shrink-0 text-[var(--accent)]" />
                  <div>
                    {item.label}
                    <small className="mt-1 block text-[var(--muted)]">{item.date}</small>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      <div className="mt-4 grid gap-3 lg:grid-cols-[3fr_2fr]">
        <section className={panel}>
          <h2 className="text-card-title font-semibold">Needs attention</h2>
          <p className={`mt-2 ${muted}`}>
            Missing evidence, upcoming expiries and new submissions.
          </p>
          {attention.length === 0 ? (
            <EmptyState
              className={emptyPanel}
              description="Items that need follow-up will appear here."
            />
          ) : (
            attention.slice(0, 6).map((document) => (
              <Link
                key={document.id}
                href={`${basePath}/documents/${document.id}`}
                className="text-body-small flex items-center gap-3 border-b border-[var(--border)]/50 py-3"
              >
                <span className="rounded-xl bg-[var(--surface-raised)] p-2 text-amber-400">
                  <FileWarning size={15} />
                </span>
                <span className="flex-1">
                  {document.type}
                  <small className="mt-1 block text-[var(--muted)]">
                    {document.owner} · {document.status}
                  </small>
                </span>
                <span className="text-[var(--accent)]">View →</span>
              </Link>
            ))
          )}
        </section>

        <section className={panel}>
          <div className="flex items-center justify-between">
            <h2 className="text-card-title font-semibold">Recent activity</h2>
            <Link href={`${basePath}/reports`} className="text-body-small text-[var(--accent)]">
              View reports <ArrowRight size={12} className="inline" />
            </Link>
          </div>
          <p className={`mt-2 ${muted}`}>Requests, uploads and review decisions</p>
          {state.activities.length === 0 ? (
            <EmptyState
              className={emptyPanel}
              description="New workspace activity will appear here."
            />
          ) : (
            state.activities.slice(0, 6).map((item) => (
              <div key={item.id} className="text-body-small mt-4 flex gap-3">
                <Activity size={15} className="shrink-0 text-[var(--accent)]" />
                <div>
                  {item.label}
                  <small className="mt-1 block text-[var(--muted)]">
                    {item.detail} · {item.date}
                  </small>
                </div>
              </div>
            ))
          )}
        </section>
      </div>
    </>
  );
}
