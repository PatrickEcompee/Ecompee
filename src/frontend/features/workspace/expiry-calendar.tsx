"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  BellRing,
  CalendarClock,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  History,
  Infinity as NoExpiryIcon,
  TriangleAlert,
} from "lucide-react";
import {
  EvidenceStatusBadge,
  PageHeading,
  PaginationBar,
  StatCard,
  documentPanel,
  formatDocumentDate,
} from "@/frontend/features/workspace/documents-overview";
import {
  getExpiryCalendar,
  type ExpiryCalendar as ExpiryCalendarData,
  type ExpiryHistoryEntry,
  type ReminderSlotState,
} from "@/frontend/services/documents";
import { cn } from "@/shared/utils/cn";

const dayMs = 86_400_000;
const weekdays = ["M", "T", "W", "T", "F", "S", "S"];
const nextDueLimit = 7;
const sectionTitle =
  "text-foreground font-[family-name:var(--font-display)] text-[15px] leading-[22.5px] font-semibold tracking-[-0.375px]";
const sectionNote = "text-muted pt-0.5 text-[12px] leading-[19.5px]";
const columnHead =
  "text-muted text-[9px] leading-[13.5px] font-semibold tracking-[1.08px] uppercase";
const scheduleColumns = "grid grid-cols-[minmax(0,2.45fr)_repeat(5,minmax(0,1fr))] min-w-[760px]";

const slotLabel: Record<ReminderSlotState, { text: string; className: string }> = {
  sent: { text: "Sent", className: "text-accent" },
  scheduled: { text: "Scheduled", className: "text-muted" },
  failed: { text: "Failed", className: "text-[#f0736b]" },
  not_sent: { text: "Not sent", className: "text-muted/60" },
};

function dayNumber(date: string) {
  return Date.parse(`${date}T00:00:00Z`) / dayMs;
}

function monthLabel(year: number, month: number) {
  return new Date(Date.UTC(year, month, 1)).toLocaleDateString("en-GB", {
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  });
}

function isoDate(year: number, month: number, day: number) {
  return new Date(Date.UTC(year, month, day)).toISOString().slice(0, 10);
}

function historyText(entry: ExpiryHistoryEntry) {
  if (entry.kind === "expired") return `${entry.requirementName} marked expired`;
  return entry.stage
    ? `${entry.stage}-day expiry reminder sent for ${entry.requirementName}`
    : `Expiry-day reminder sent for ${entry.requirementName}`;
}

export function SectionHeader({
  title,
  note,
  icon: Icon,
  action,
}: {
  title: string;
  note: string;
  icon?: typeof History;
  action?: React.ReactNode;
}) {
  return (
    <div className="flex items-start justify-between gap-3 px-5 pt-5 pb-3">
      <div>
        <h2 className={sectionTitle}>{title}</h2>
        <p className={sectionNote}>{note}</p>
      </div>
      {Icon && <Icon size={16} aria-hidden="true" className="text-muted shrink-0" />}
      {action}
    </div>
  );
}

function DueCalendar({ data }: { data: ExpiryCalendarData }) {
  const [year, month] = data.today.split("-").map(Number);
  const [view, setView] = useState({ year, month: month - 1 });
  const days = new Date(Date.UTC(view.year, view.month + 1, 0)).getUTCDate();
  const offset = (new Date(Date.UTC(view.year, view.month, 1)).getUTCDay() + 6) % 7;
  const byDay = new Map<string, { due: number; overdue: number }>();
  for (const item of data.items) {
    const entry = byDay.get(item.expiryDate) ?? { due: 0, overdue: 0 };
    if (item.expiryDate < data.today) entry.overdue += 1;
    else entry.due += 1;
    byDay.set(item.expiryDate, entry);
  }
  const navButton =
    "border-foreground/10 bg-foreground/[0.04] text-foreground hover:bg-foreground/[0.08] flex size-7 items-center justify-center rounded-2xl border-[0.667px]";

  function move(step: number) {
    setView((current) => {
      const next = new Date(Date.UTC(current.year, current.month + step, 1));
      return { year: next.getUTCFullYear(), month: next.getUTCMonth() };
    });
  }

  return (
    <section className={cn(documentPanel, "flex flex-col")}>
      <SectionHeader title="Due dates" note="Company and worker evidence with an expiry date" />
      <div className="px-5 pb-5">
        <div className="flex items-center justify-between">
          <p
            className="text-foreground text-[12px] leading-[18px] font-semibold"
            aria-live="polite"
          >
            {monthLabel(view.year, view.month)}
          </p>
          <div className="flex items-center gap-1">
            <button
              type="button"
              aria-label="Previous month"
              onClick={() => move(-1)}
              className={navButton}
            >
              <ChevronLeft size={14} aria-hidden="true" />
            </button>
            <button
              type="button"
              aria-label="Next month"
              onClick={() => move(1)}
              className={navButton}
            >
              <ChevronRight size={14} aria-hidden="true" />
            </button>
          </div>
        </div>
        <div className="grid grid-cols-7 gap-1 pt-3" aria-hidden="true">
          {weekdays.map((day, index) => (
            <span
              key={index}
              className="text-muted text-center text-[9px] leading-[13.5px] font-semibold tracking-[0.45px] uppercase"
            >
              {day}
            </span>
          ))}
        </div>
        <div className="grid grid-cols-7 gap-1 pt-1">
          {Array.from({ length: offset }, (_, index) => (
            <span key={`blank-${index}`} aria-hidden="true" />
          ))}
          {Array.from({ length: days }, (_, index) => {
            const date = isoDate(view.year, view.month, index + 1);
            const entry = byDay.get(date);
            const count = (entry?.due ?? 0) + (entry?.overdue ?? 0);
            return (
              <div
                key={date}
                aria-label={`${formatDocumentDate(date)}${count ? `, ${count} ${count === 1 ? "document" : "documents"} due` : ""}`}
                className="border-foreground/[0.06] bg-foreground/[0.02] flex aspect-square flex-col items-center justify-center rounded-2xl border-[0.667px]"
              >
                <span
                  className={cn(
                    "text-[10px] leading-[15px]",
                    date === data.today ? "text-accent font-bold" : "text-foreground/70",
                  )}
                >
                  {index + 1}
                </span>
                {entry && (
                  <span className="flex gap-0.5 pt-0.5">
                    {entry.overdue > 0 && <span className="size-1.5 rounded-full bg-[#f0736b]" />}
                    {entry.due > 0 && <span className="size-1.5 rounded-full bg-[#e8b23a]" />}
                  </span>
                )}
              </div>
            );
          })}
        </div>
        <div className="flex items-center gap-4 pt-3">
          <span className="text-muted flex items-center gap-1.5 text-[9px] leading-[13.5px]">
            <span className="size-1.5 rounded-full bg-[#e8b23a]" />
            Due
          </span>
          <span className="text-muted flex items-center gap-1.5 text-[9px] leading-[13.5px]">
            <span className="size-1.5 rounded-full bg-[#f0736b]" />
            Overdue
          </span>
        </div>
      </div>
    </section>
  );
}

function NextDueDates({ data, basePath }: { data: ExpiryCalendarData; basePath: string }) {
  const upcoming = data.items
    .filter((item) => item.expiryDate >= data.today)
    .slice(0, nextDueLimit);
  return (
    <section className={cn(documentPanel, "flex flex-col")}>
      <SectionHeader title="Next due dates" note="Closest first, across all subcontractors" />
      <div className="px-5 pb-5">
        {upcoming.length ? (
          <ul aria-label="Next due dates" className="-mx-1">
            {upcoming.map((item, index) => {
              const left = dayNumber(item.expiryDate) - dayNumber(data.today);
              return (
                <li key={item.documentId}>
                  <Link
                    href={`${basePath}/documents/${item.documentId}`}
                    className={cn(
                      "hover:bg-foreground/[0.03] flex items-center gap-3 rounded-2xl px-1 py-2.5",
                      index > 0 && "border-foreground/5 rounded-t-none border-t-[0.667px]",
                    )}
                  >
                    <span className="min-w-0 flex-1">
                      <span className="text-foreground block truncate text-[11px] leading-[16.5px] font-medium">
                        {item.requirementName}
                      </span>
                      <span className="text-muted block truncate text-[10px] leading-[15px]">
                        {item.ownerName} · {formatDocumentDate(item.expiryDate)}
                      </span>
                    </span>
                    <span className="text-muted shrink-0 text-[9px] leading-[13.5px]">
                      {item.status !== "expiring"
                        ? formatDocumentDate(item.expiryDate)
                        : left === 0
                          ? "Due today"
                          : `${left}d left`}
                    </span>
                    <EvidenceStatusBadge status={item.status} />
                  </Link>
                </li>
              );
            })}
          </ul>
        ) : (
          <p className="text-muted py-10 text-center text-[12px] leading-[18px]">
            No upcoming due dates.
          </p>
        )}
      </div>
    </section>
  );
}

function ReminderSchedule({ data, basePath }: { data: ExpiryCalendarData; basePath: string }) {
  const [page, setPage] = useState(1);
  const [perPage, setPerPage] = useState(10);
  const upcoming = data.items.filter((item) => item.expiryDate >= data.today);
  const pages = Math.max(1, Math.ceil(upcoming.length / perPage));
  const current = Math.min(page, pages);
  const shown = upcoming.slice((current - 1) * perPage, current * perPage);
  const cell =
    "border-foreground/[0.04] flex flex-col justify-center border-b-[0.667px] py-2.5 pr-3";

  return (
    <section className={cn(documentPanel, "mt-4")}>
      <SectionHeader
        title="Reminder schedule"
        note="One reminder per interval. Duplicates are prevented."
        icon={BellRing}
      />
      <div className="px-5 pb-5">
        {shown.length ? (
          <>
            <div className="overflow-x-auto">
              <div role="table" aria-label="Reminder schedule" className="min-w-[760px]">
                <div role="row" className={scheduleColumns}>
                  {["Document", "Expires", "60 days", "30 days", "15 days", "On expiry"].map(
                    (heading) => (
                      <span
                        key={heading}
                        role="columnheader"
                        className={cn(
                          columnHead,
                          "border-foreground/[0.06] border-b-[0.667px] py-2",
                        )}
                      >
                        {heading}
                      </span>
                    ),
                  )}
                </div>
                {shown.map((item) => (
                  <div key={item.documentId} role="row" className={scheduleColumns}>
                    <div role="cell" className={cell}>
                      <Link
                        href={`${basePath}/documents/${item.documentId}`}
                        className="text-foreground hover:text-accent block max-w-[220px] truncate text-[11px] leading-[16.5px] font-medium"
                      >
                        {item.requirementName}
                      </Link>
                      <span className="text-muted truncate text-[9px] leading-[13.5px]">
                        {item.ownerName}
                      </span>
                    </div>
                    <div role="cell" className={cell}>
                      <span className="text-foreground/70 text-[10px] leading-[15px]">
                        {formatDocumentDate(item.expiryDate)}
                      </span>
                    </div>
                    {item.reminders.map((reminder) => (
                      <div key={reminder.stage} role="cell" className={cell}>
                        <span className="text-foreground/70 text-[10px] leading-[15px]">
                          {formatDocumentDate(reminder.date)}
                        </span>
                        <span
                          className={cn(
                            "text-[9px] leading-[13.5px] font-semibold",
                            slotLabel[reminder.state].className,
                          )}
                        >
                          {slotLabel[reminder.state].text}
                        </span>
                      </div>
                    ))}
                  </div>
                ))}
              </div>
            </div>
            <PaginationBar
              noun="reminders"
              total={upcoming.length}
              page={current}
              perPage={perPage}
              onPage={setPage}
              onPerPage={(value) => {
                setPerPage(value);
                setPage(1);
              }}
            />
          </>
        ) : (
          <p className="text-muted py-10 text-center text-[12px] leading-[18px]">
            No upcoming reminders.
          </p>
        )}
        <p className="text-muted pt-3 text-[9px] leading-[14.625px]">
          Reminders are recorded against the document and its owner. No reminder is created for
          evidence marked No expiry.
        </p>
      </div>
    </section>
  );
}

function ReminderHistory({ data }: { data: ExpiryCalendarData }) {
  return (
    <section className={cn(documentPanel, "mt-4")}>
      <SectionHeader
        title="Reminder history"
        note="Every reminder and expiry event with its timestamp"
        icon={History}
      />
      <div className="px-5 pb-5">
        {data.history.length ? (
          <ul aria-label="Reminder history" className="space-y-2.5">
            {data.history.map((entry, index) => (
              <li key={`${entry.kind}-${entry.at}-${index}`} className="flex items-start gap-2.5">
                <span className="bg-accent mt-1.5 size-1.5 shrink-0 rounded-full" />
                <span className="min-w-0">
                  <span className="text-foreground/75 block text-[10px] leading-[13.75px]">
                    {historyText(entry)}
                  </span>
                  <span className="text-muted block text-[9px] leading-[13.5px]">
                    {entry.subcontractorName} · System · {formatDocumentDate(entry.at)}
                  </span>
                </span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-muted py-6 text-center text-[12px] leading-[18px]">
            No reminders have been sent yet.
          </p>
        )}
      </div>
    </section>
  );
}

export function ExpiryCalendar({
  organizationId,
  basePath,
}: {
  organizationId: string;
  basePath: string;
}) {
  const [data, setData] = useState<ExpiryCalendarData | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let active = true;
    getExpiryCalendar(organizationId)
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
        eyebrow="Expiry control"
        title="Expiry calendar"
        description="Dated evidence schedules reminders 60, 30 and 15 days before expiry and on the expiry date. Documents marked No expiry never create reminders."
      />
      {!data ? (
        <div className={cn(documentPanel, "mt-4")}>
          <p
            role={failed ? "alert" : "status"}
            className="text-muted px-4 py-10 text-center text-[12px] leading-[18px]"
          >
            {failed
              ? "The expiry calendar could not be loaded. Refresh the page to try again."
              : "Loading expiry calendar…"}
          </p>
        </div>
      ) : (
        <>
          <div className="grid gap-3 pt-4 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard
              highlight
              label="Due within 30 days"
              value={data.stats.dueSoon}
              note="Review and request replacements"
              icon={CalendarClock}
            />
            <StatCard
              label="Overdue"
              value={data.stats.overdue}
              note="Expired and awaiting replacement"
              icon={TriangleAlert}
            />
            <StatCard
              label="Upcoming due dates"
              value={data.stats.upcoming}
              note="Reminders scheduled automatically"
              icon={CalendarDays}
            />
            <StatCard
              label="No expiry"
              value={data.stats.noExpiry}
              note="No reminders are sent for these"
              icon={NoExpiryIcon}
            />
          </div>
          <div className="grid gap-3 pt-4 lg:grid-cols-[452fr_520fr]">
            <DueCalendar data={data} />
            <NextDueDates data={data} basePath={basePath} />
          </div>
          <ReminderSchedule data={data} basePath={basePath} />
          <ReminderHistory data={data} />
        </>
      )}
    </>
  );
}
