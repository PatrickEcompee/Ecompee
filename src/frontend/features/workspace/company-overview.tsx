"use client";

import { useEffect, useId, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  Building2,
  CalendarClock,
  CircleCheck,
  CircleX,
  ClipboardCheck,
  Clock3,
  FileUp,
  FileWarning,
  Plus,
  Send,
  TriangleAlert,
  type LucideIcon,
} from "lucide-react";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  PolarAngleAxis,
  RadialBar,
  RadialBarChart,
  ResponsiveContainer,
  XAxis,
  YAxis,
} from "recharts";
import {
  PageHeading,
  StatCard,
  documentPanel,
  evidenceStatusLabel,
  formatDocumentDate,
  useIndustryLabels,
} from "@/frontend/features/workspace/documents-overview";
import { SectionHeader } from "@/frontend/features/workspace/expiry-calendar";
import {
  getWorkspaceDashboard,
  type AttentionKind,
  type EvidenceStatus,
  type WorkspaceDashboard,
} from "@/frontend/services/documents";
import { cn } from "@/shared/utils/cn";

const axisTick = { fill: "#8fa3b5", fontSize: 10 };
const gridStroke = "rgb(255 255 255 / 0.06)";
const statusOrder: EvidenceStatus[] = [
  "missing",
  "requested",
  "awaiting_review",
  "accepted",
  "rejected",
  "expiring",
  "expired",
];
const statusColor: Record<EvidenceStatus, string> = {
  missing: "#8fa3b5",
  requested: "#9fb2c4",
  awaiting_review: "#e8b23a",
  accepted: "#70f000",
  rejected: "#f0736b",
  expiring: "#e8b23a",
  expired: "#f0736b",
};

const attentionStyle: Record<
  AttentionKind,
  { icon: LucideIcon; box: string; label: string; tone: string; action: string }
> = {
  expired: {
    icon: TriangleAlert,
    box: "bg-[#f0736b]/[0.09] text-[#f0736b]",
    label: "Expired",
    tone: "text-[#f0736b]",
    action: "Send request",
  },
  missing: {
    icon: FileWarning,
    box: "bg-[#f0736b]/[0.09] text-[#f0736b]",
    label: "Missing",
    tone: "text-[#f0736b]",
    action: "Send request",
  },
  expiring: {
    icon: CalendarClock,
    box: "bg-[#e8b23a]/[0.09] text-[#e8b23a]",
    label: "Expiring soon",
    tone: "text-[#e8b23a]",
    action: "Follow up",
  },
  awaiting_review: {
    icon: ClipboardCheck,
    box: "bg-[#e8b23a]/[0.09] text-[#e8b23a]",
    label: "Awaiting review",
    tone: "text-[#e8b23a]",
    action: "Review",
  },
};

const activityIcon: Record<WorkspaceDashboard["activity"][number]["kind"], LucideIcon> = {
  request: Send,
  upload: FileUp,
  accepted: CircleCheck,
  rejected: CircleX,
  reminder: Clock3,
  expired: TriangleAlert,
};

function percent(value: number, total: number) {
  return total ? Math.round((value / total) * 100) : 0;
}

function greeting() {
  const hour = Number(
    new Date().toLocaleString("en-GB", {
      hour: "numeric",
      hour12: false,
      timeZone: "Europe/Dublin",
    }),
  );
  return hour < 12 ? "Good morning" : hour < 18 ? "Good afternoon" : "Good evening";
}

function weekday(date: string) {
  return new Date(`${date}T00:00:00Z`).toLocaleDateString("en-GB", {
    weekday: "short",
    timeZone: "UTC",
  });
}

function activityText(item: WorkspaceDashboard["activity"][number]) {
  switch (item.kind) {
    case "request":
      return `Request sent for ${item.subject}`;
    case "upload":
      return item.actorName
        ? `${item.subject} uploaded by ${item.actorName}`
        : `${item.subject} uploaded`;
    case "accepted":
      return `${item.subject} accepted`;
    case "rejected":
      return `${item.subject} rejected`;
    case "reminder":
      return item.stage
        ? `${item.stage}-day expiry reminder sent for ${item.subject}`
        : `Expiry-day reminder sent for ${item.subject}`;
    case "expired":
      return `${item.subject} marked expired`;
  }
}

function attentionDetail(item: WorkspaceDashboard["attention"][number]) {
  if (item.kind === "expired") return `${item.days}d overdue`;
  if (item.kind === "expiring") return item.days ? `${item.days}d left` : "Due today";
  if (item.kind === "awaiting_review")
    return item.days ? `Submitted ${item.days}d ago` : "Submitted today";
  return "Not yet received";
}

function EmptyNote({ children }: { children: React.ReactNode }) {
  return <p className="text-muted py-10 text-center text-[12px] leading-[18px]">{children}</p>;
}

function RequestFlow({ data }: { data: WorkspaceDashboard }) {
  const { flow } = data;
  const steps = [
    { label: "Required", value: flow.required },
    { label: "Requested", value: flow.requested },
    { label: "Received", value: flow.received },
    { label: "Awaiting review", value: flow.awaitingReview },
    { label: "Accepted", value: flow.accepted, strong: true },
  ];
  return (
    <section className={cn(documentPanel, "flex flex-col")}>
      <SectionHeader
        title="Document Request Flow"
        note="Every assigned requirement, from requested to accepted. Counts include all active subcontractors with no date filter."
      />
      <div className="flex flex-1 flex-col px-5 pb-5">
        <ul
          aria-label={steps.map((step) => `${step.label}: ${step.value}`).join(". ")}
          className="space-y-2.5 pt-1"
        >
          {steps.map((step) => (
            <li key={step.label} className="flex items-center gap-3">
              <span className="text-muted w-[92px] shrink-0 text-[11px] leading-[16.5px] font-medium">
                {step.label}
              </span>
              <span className="bg-foreground/[0.04] flex h-7 min-w-0 flex-1 overflow-hidden rounded-[14px]">
                {step.value > 0 ? (
                  <span
                    style={{ width: `${Math.max(percent(step.value, flow.required), 6)}%` }}
                    className={cn(
                      "flex h-7 items-center justify-end rounded-[14px] bg-gradient-to-r pr-2 text-[11px] leading-[16.5px] font-bold text-[#061626]",
                      step.strong ? "from-accent/35 to-accent" : "from-accent/10 to-accent/55",
                    )}
                  >
                    {step.value}
                  </span>
                ) : (
                  <span className="text-muted flex items-center pl-2 text-[11px] leading-[16.5px] font-bold">
                    0
                  </span>
                )}
              </span>
            </li>
          ))}
        </ul>
        <div className="border-foreground/[0.06] mt-auto flex flex-wrap items-center justify-between gap-2 border-t-[0.667px] pt-3">
          <span className="text-muted text-[11px] leading-[16.5px]">
            Required → Requested → Received → Review → Accepted
          </span>
          <span className="text-accent! text-[11px] leading-[16.5px] font-semibold">
            {percent(flow.received, flow.required)}% received ·{" "}
            {percent(flow.accepted, flow.required)}% accepted
          </span>
        </div>
      </div>
    </section>
  );
}

export function AcceptedRing({ data }: { data: Pick<WorkspaceDashboard, "flow"> }) {
  const { flow } = data;
  const accepted = percent(flow.accepted, flow.required);
  return (
    <section className={cn(documentPanel, "flex flex-col")}>
      <SectionHeader
        title="Requirements Accepted"
        note="Human-accepted evidence against every assigned requirement"
      />
      <div className="px-5 pb-5">
        <div
          role="img"
          aria-label={`${flow.accepted} of ${flow.required} requirements accepted, ${accepted} percent. ${flow.received} documents received including those awaiting review.`}
          className="relative h-[170px] pt-1"
        >
          <ResponsiveContainer width="100%" height={166}>
            <RadialBarChart
              data={[{ value: accepted }]}
              startAngle={225}
              endAngle={-45}
              cy={74}
              innerRadius={60}
              outerRadius={72}
              barSize={12}
            >
              <PolarAngleAxis type="number" domain={[0, 100]} tick={false} axisLine={false} />
              <RadialBar
                dataKey="value"
                cornerRadius={6}
                fill="#70f000"
                background={{ fill: "rgb(255 255 255 / 0.06)" }}
                isAnimationActive={false}
              />
            </RadialBarChart>
          </ResponsiveContainer>
          <div className="absolute inset-0 flex flex-col items-center justify-center pt-3">
            <span className="text-foreground font-[family-name:var(--font-display)] text-[38px] leading-[38px] font-semibold">
              {accepted}%
            </span>
            <span className="text-muted pt-1.5 text-[9px] leading-[16.5px]">
              {flow.accepted} of {flow.required} accepted
            </span>
          </div>
        </div>
        <div className="flex items-center justify-center gap-4 pt-2 text-[10px] leading-[15px]">
          <span>
            <span className="text-foreground font-semibold">{flow.received}</span>
            <span className="text-muted"> received</span>
          </span>
          <span aria-hidden="true" className="bg-foreground/15 h-3 w-px" />
          <span>
            <span className="text-foreground font-semibold">
              {flow.awaitingReview + flow.rejected}
            </span>
            <span className="text-muted"> in review or rejected</span>
          </span>
        </div>
        <p className="text-muted/70 pt-2 text-center text-[10px] leading-[16.25px]">
          Evidence tracking only, not a legal-compliance score. Authorised reviewers make every
          document decision.
        </p>
      </div>
    </section>
  );
}

export function StatusChart({ data }: { data: Pick<WorkspaceDashboard, "statusCounts"> }) {
  const rows = statusOrder.map((status) => ({
    status,
    label: evidenceStatusLabel[status],
    count: data.statusCounts[status] ?? 0,
  }));
  return (
    <section className={cn(documentPanel, "flex flex-col")}>
      <SectionHeader title="Documents by Status" note="All tracked company and worker evidence" />
      <div className="px-5 pb-5">
        <div
          role="img"
          aria-label={rows.map((row) => `${row.label}: ${row.count}`).join(". ")}
          className="h-[210px]"
        >
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={rows} margin={{ top: 8, right: 4, bottom: 0, left: -24 }}>
              <CartesianGrid vertical={false} stroke={gridStroke} strokeDasharray="3 3" />
              <XAxis
                dataKey="label"
                interval={0}
                angle={-28}
                textAnchor="end"
                height={56}
                tick={{ ...axisTick, fontSize: 9 }}
                axisLine={false}
                tickLine={false}
              />
              <YAxis allowDecimals={false} tick={axisTick} axisLine={false} tickLine={false} />
              <Bar dataKey="count" barSize={14} radius={[3, 3, 0, 0]} isAnimationActive={false}>
                {rows.map((row) => (
                  <Cell
                    key={row.status}
                    fill={statusColor[row.status]}
                    fillOpacity={row.status === "accepted" ? 1 : 0.75}
                  />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>
    </section>
  );
}

function TradeBars({ data }: { data: WorkspaceDashboard }) {
  const industries = useIndustryLabels();
  const max = Math.max(1, ...data.trades.map((trade) => trade.count));
  return (
    <section className={cn(documentPanel, "flex flex-col")}>
      <SectionHeader
        title="Requirements by Trade"
        note="Open requirements across active subcontractors"
      />
      <div className="px-5 pb-5">
        {data.trades.length ? (
          <ul
            aria-label={data.trades
              .map((trade) => `${industries.label(trade.industry)}: ${trade.count}`)
              .join(". ")}
            className="space-y-3 pt-2"
          >
            {data.trades.map((trade) => (
              <li key={trade.industry} className="flex items-center gap-3">
                <span className="text-muted w-[88px] shrink-0 truncate text-[11px] leading-[16.5px]">
                  {industries.label(trade.industry)}
                </span>
                <span className="bg-foreground/5 h-2 min-w-0 flex-1 overflow-hidden rounded-full">
                  <span
                    style={{ width: `${(trade.count / max) * 100}%` }}
                    className="to-accent block h-2 rounded-full bg-gradient-to-r from-[#3e7f1f]"
                  />
                </span>
                <span className="text-foreground w-6 shrink-0 text-right text-[11px] leading-[16.5px] font-semibold">
                  {trade.count}
                </span>
              </li>
            ))}
          </ul>
        ) : (
          <EmptyNote>No open requirements.</EmptyNote>
        )}
      </div>
    </section>
  );
}

function ActivityChart({ data }: { data: WorkspaceDashboard }) {
  const gradient = useId().replace(/:/g, "");
  const rows = data.days.map((day) => ({ ...day, label: weekday(day.date) }));
  const uploads = rows.reduce((sum, day) => sum + day.uploads, 0);
  const decisions = rows.reduce((sum, day) => sum + day.decisions, 0);
  return (
    <section className={cn(documentPanel, "flex flex-col")}>
      <SectionHeader
        title="Uploads & Review Decisions"
        note="Recorded activity over the last 7 days. Every value comes from the workspace activity log."
      />
      <div className="px-5 pb-5">
        <div
          role="img"
          aria-label={`Last seven days: ${uploads} uploads and ${decisions} review decisions recorded.`}
          className="-ml-3 h-[200px] pt-1"
        >
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={rows} margin={{ top: 8, right: 8, bottom: 0, left: -12 }}>
              <defs>
                <linearGradient id={gradient} x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#70f000" stopOpacity={0.28} />
                  <stop offset="100%" stopColor="#70f000" stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid vertical={false} stroke={gridStroke} strokeDasharray="3 3" />
              <XAxis dataKey="label" tick={axisTick} axisLine={false} tickLine={false} />
              <YAxis
                allowDecimals={false}
                domain={[0, (max: number) => Math.max(4, max)]}
                tick={axisTick}
                axisLine={false}
                tickLine={false}
                width={32}
              />
              <Area
                type="monotone"
                dataKey="uploads"
                stroke="#70f000"
                strokeWidth={2}
                fill={`url(#${gradient})`}
                isAnimationActive={false}
              />
              <Area
                type="monotone"
                dataKey="decisions"
                stroke="#7fb3d5"
                strokeWidth={1.6}
                fill="transparent"
                isAnimationActive={false}
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
        <div className="flex items-center gap-4 pt-2">
          <span className="text-muted flex items-center gap-1.5 text-[10px] leading-[15px]">
            <span className="bg-accent size-2 rounded-full" />
            Uploads ({uploads})
          </span>
          <span className="text-muted flex items-center gap-1.5 text-[10px] leading-[15px]">
            <span className="size-2 rounded-full bg-[#7fb3d5]" />
            Review decisions ({decisions})
          </span>
        </div>
      </div>
    </section>
  );
}

function NeedsAttention({ data, basePath }: { data: WorkspaceDashboard; basePath: string }) {
  return (
    <section className={cn(documentPanel, "flex flex-col")}>
      <SectionHeader
        title="Needs attention"
        note="Expired evidence, upcoming expiries, missing documents and new submissions"
      />
      <div className="px-5 pb-5">
        {data.attention.length ? (
          <ul aria-label="Needs attention">
            {data.attention.map((item, index) => {
              const style = attentionStyle[item.kind];
              const Icon = style.icon;
              const href =
                item.kind === "expired" || item.kind === "missing" || !item.documentId
                  ? item.workerId
                    ? `${basePath}/workers/${item.workerId}`
                    : `${basePath}/subcontractors/${item.subcontractorId}`
                  : `${basePath}/documents/${item.documentId}`;
              return (
                <li
                  key={`${item.kind}-${item.subcontractorId}-${item.workerId}-${item.requirementName}`}
                  className={cn(
                    "flex items-center gap-3 py-3",
                    index === 0 && "pt-0",
                    index > 0 && "border-foreground/5 border-t-[0.667px]",
                    index === data.attention.length - 1 && "pb-0",
                  )}
                >
                  <span
                    className={cn(
                      "flex size-8 shrink-0 items-center justify-center rounded-xl",
                      style.box,
                    )}
                  >
                    <Icon size={16} aria-hidden="true" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="text-foreground block truncate text-[12px] leading-[18px] font-medium">
                      {item.requirementName}
                    </span>
                    <span className="text-muted block truncate text-[10px] leading-[15px]">
                      {item.workerName ?? item.subcontractorName} ·{" "}
                      <span className={style.tone}>{style.label}</span> · {attentionDetail(item)}
                    </span>
                  </span>
                  <Link
                    href={href}
                    className="text-accent! flex shrink-0 items-center gap-1 text-[11px] leading-[16.5px] font-semibold hover:underline"
                  >
                    {style.action}
                    <ArrowRight size={12} aria-hidden="true" />
                  </Link>
                </li>
              );
            })}
          </ul>
        ) : (
          <EmptyNote>Nothing needs attention right now.</EmptyNote>
        )}
      </div>
    </section>
  );
}

function RecentActivity({ data, basePath }: { data: WorkspaceDashboard; basePath: string }) {
  return (
    <section className={cn(documentPanel, "flex flex-col")}>
      <SectionHeader
        title="Recent activity"
        note="Requests, uploads and review decisions"
        action={
          <Link
            href={`${basePath}/reports`}
            className="text-accent! shrink-0 text-[11px] leading-[16.5px] font-semibold hover:underline"
          >
            View reports
          </Link>
        }
      />
      <div className="px-5 pb-5">
        {data.activity.length ? (
          <ul aria-label="Recent activity" className="space-y-3.5">
            {data.activity.map((item, index) => {
              const Icon = activityIcon[item.kind];
              return (
                <li key={`${item.kind}-${item.at}-${index}`} className="flex items-start gap-2.5">
                  <span className="border-foreground/[0.06] bg-foreground/[0.04] text-accent flex size-7 shrink-0 items-center justify-center rounded-2xl border-[0.667px]">
                    <Icon size={14} aria-hidden="true" />
                  </span>
                  <span className="min-w-0">
                    <span className="text-foreground block text-[11px] leading-[15.125px]">
                      {activityText(item)}
                    </span>
                    <span className="text-muted block truncate pt-0.5 text-[10px] leading-[15px]">
                      {item.subcontractorName} · {formatDocumentDate(item.at)}
                    </span>
                  </span>
                </li>
              );
            })}
          </ul>
        ) : (
          <EmptyNote>No activity in the last 30 days.</EmptyNote>
        )}
      </div>
    </section>
  );
}

export function CompanyOverview({
  organizationId,
  basePath,
  workspaceName,
  userName,
  onAdd,
}: {
  organizationId?: string;
  basePath: string;
  workspaceName?: string;
  userName?: string | null;
  onAdd?: () => void;
}) {
  const [data, setData] = useState<WorkspaceDashboard | null>(null);
  const [failed, setFailed] = useState(false);
  const firstName = userName?.trim().split(/\s+/)[0];

  useEffect(() => {
    if (!organizationId) return;
    let active = true;
    getWorkspaceDashboard(organizationId)
      .then((result) => {
        if (active) setData(result);
      })
      .catch(() => {
        if (active) setFailed(true);
      });
    return () => {
      active = false;
    };
  }, [organizationId]);

  return (
    <>
      <PageHeading
        eyebrow={workspaceName || "Company workspace"}
        title={firstName ? `${greeting()}, ${firstName}` : greeting()}
        description="Here’s what needs your attention today across subcontractor and worker evidence."
        action={
          onAdd && (
            <button
              type="button"
              onClick={onAdd}
              className="bg-accent text-accent-foreground inline-flex h-10 items-center gap-2 rounded-xl px-4 text-[14px] leading-5 font-semibold shadow-[0_0_0_1px_rgb(112_240_0/0.25)]"
            >
              <Plus size={16} aria-hidden="true" /> Add subcontractor
            </button>
          )
        }
      />
      {!data ? (
        <div className={cn(documentPanel, "mt-4")}>
          <p
            role={failed || !organizationId ? "alert" : "status"}
            className="text-muted px-4 py-10 text-center text-[12px] leading-[18px]"
          >
            {failed || !organizationId
              ? "The dashboard could not be loaded. Refresh the page to try again."
              : "Loading dashboard…"}
          </p>
        </div>
      ) : (
        <>
          <div className="grid gap-3 pt-4 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard
              highlight
              label="Total subcontractors"
              value={data.stats.subcontractors}
              note={`${data.stats.workers} linked ${data.stats.workers === 1 ? "worker" : "workers"}`}
              icon={Building2}
            />
            <StatCard
              label="Outstanding requirements"
              value={data.stats.outstanding}
              note="Missing or requested evidence"
              icon={FileWarning}
            />
            <StatCard
              label="Awaiting review"
              value={data.stats.awaitingReview}
              note="Submitted, not yet decided"
              icon={ClipboardCheck}
            />
            <StatCard
              label="Expiring in 30 days"
              value={data.stats.expiringSoon}
              note="Needs a replacement or follow-up"
              icon={CalendarClock}
            />
          </div>
          <div className="grid gap-3 pt-4 lg:grid-cols-[648fr_324fr]">
            <RequestFlow data={data} />
            <AcceptedRing data={data} />
          </div>
          <div className="grid gap-3 pt-4 lg:grid-cols-3">
            <StatusChart data={data} />
            <TradeBars data={data} />
            <ActivityChart data={data} />
          </div>
          <div className="grid gap-3 pt-4 lg:grid-cols-[598fr_374fr]">
            <NeedsAttention data={data} basePath={basePath} />
            <RecentActivity data={data} basePath={basePath} />
          </div>
        </>
      )}
    </>
  );
}
