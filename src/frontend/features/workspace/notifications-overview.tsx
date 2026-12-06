"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  BellRing,
  CircleCheck,
  CircleX,
  Clock3,
  FileUp,
  LinkIcon,
  MailCheck,
  TriangleAlert,
  type LucideIcon,
} from "lucide-react";
import {
  PageHeading,
  StatCard,
  documentPanel,
} from "@/frontend/features/workspace/documents-overview";
import { SectionHeader } from "@/frontend/features/workspace/expiry-calendar";
import {
  listWorkspaceNotifications,
  type NotificationKind,
  type WorkspaceNotification,
  type WorkspaceNotifications,
} from "@/frontend/services/documents";
import { cn } from "@/shared/utils/cn";

type Filter = "all" | "action" | "uploads" | "reviews" | "requests" | "expiry";

const filters: { value: Filter; label: string; kinds?: NotificationKind[]; managersOnly?: true }[] =
  [
    { value: "all", label: "All" },
    { value: "action", label: "Needs action" },
    { value: "uploads", label: "Uploads", kinds: ["upload"] },
    { value: "reviews", label: "Review decisions", kinds: ["accepted", "rejected"] },
    {
      value: "requests",
      label: "Requests",
      kinds: ["request_opened", "request_submitted", "request_expired"],
      managersOnly: true,
    },
    { value: "expiry", label: "Expiry", kinds: ["reminder", "expired"] },
  ];

const kindStyle: Record<NotificationKind, { icon: LucideIcon; tone: string; label: string }> = {
  upload: { icon: FileUp, tone: "text-accent", label: "Upload" },
  accepted: { icon: CircleCheck, tone: "text-accent", label: "Accepted" },
  rejected: { icon: CircleX, tone: "text-[#f0736b]", label: "Rejected" },
  request_opened: { icon: LinkIcon, tone: "text-[#7fb3d5]", label: "Request" },
  request_submitted: { icon: MailCheck, tone: "text-accent", label: "Request" },
  request_expired: { icon: Clock3, tone: "text-[#e8b23a]", label: "Request" },
  reminder: { icon: BellRing, tone: "text-[#e8b23a]", label: "Reminder" },
  expired: { icon: TriangleAlert, tone: "text-[#f0736b]", label: "Expired" },
};

const dayKey = (value: string | number) =>
  new Date(value).toLocaleDateString("en-CA", { timeZone: "Europe/Dublin" });

function dayLabel(key: string, today: string, yesterday: string) {
  if (key === today) return "Today";
  if (key === yesterday) return "Yesterday";
  return new Date(`${key}T00:00:00Z`).toLocaleDateString("en-GB", {
    weekday: "long",
    day: "numeric",
    month: "short",
    timeZone: "UTC",
  });
}

function timeLabel(value: string, isDateOnly: boolean) {
  if (isDateOnly) return "";
  return new Date(value).toLocaleTimeString("en-GB", {
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "Europe/Dublin",
  });
}

function actionFor(item: WorkspaceNotification, basePath: string) {
  if (item.target.type === "requests") return { href: `${basePath}/requests`, label: "Requests" };
  if (item.target.type === "owner")
    return {
      href: item.target.workerId
        ? `${basePath}/workers/${item.target.workerId}`
        : `${basePath}/subcontractors/${item.target.subcontractorId}`,
      label: "Send request",
    };
  return {
    href: `${basePath}/documents/${item.target.documentId}`,
    label: item.kind === "upload" && item.needsAction ? "Review" : "View",
  };
}

function NotificationRow({ item, basePath }: { item: WorkspaceNotification; basePath: string }) {
  const style = kindStyle[item.kind];
  const Icon = style.icon;
  const action = actionFor(item, basePath);
  const time = timeLabel(item.at, item.kind === "expired" || item.kind === "request_expired");
  return (
    <li className="border-foreground/[0.04] flex items-start gap-3 border-b-[0.667px] px-5 py-3.5 last:border-b-0">
      <span
        className={cn(
          "border-foreground/[0.06] bg-foreground/[0.04] flex size-8 shrink-0 items-center justify-center rounded-2xl border-[0.667px]",
          style.tone,
        )}
      >
        <Icon size={14} aria-hidden="true" />
      </span>
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2">
          <p className="text-foreground text-[12px] leading-[18px] font-semibold">{item.title}</p>
          {item.needsAction && (
            <span className="rounded-full bg-[#e8b23a]/15 px-2 py-0.5 text-[9px] leading-[13.5px] font-semibold tracking-[0.45px] text-[#e8b23a] uppercase">
              Needs action
            </span>
          )}
        </div>
        <p className="text-muted pt-0.5 text-[11px] leading-[16.5px]">{item.detail}</p>
        <p className="text-muted pt-1 text-[10px] leading-[15px]">
          <span className={style.tone}>{style.label}</span>
          {" · "}
          {item.subcontractorName}
          {time && ` · ${time}`}
        </p>
      </div>
      <Link
        href={action.href}
        className="text-accent! flex shrink-0 items-center gap-1 self-center text-[11px] leading-[16.5px] font-semibold hover:underline"
      >
        {action.label} <ArrowRight size={12} aria-hidden="true" />
      </Link>
    </li>
  );
}

export function NotificationsOverview({
  organizationId,
  basePath,
}: {
  organizationId: string;
  basePath: string;
}) {
  const [data, setData] = useState<WorkspaceNotifications | null>(null);
  const [state, setState] = useState<"loading" | "error" | "ready">("loading");
  const [filter, setFilter] = useState<Filter>("all");
  const [now] = useState(() => Date.now());

  useEffect(() => {
    let active = true;
    listWorkspaceNotifications(organizationId)
      .then((result) => {
        if (!active) return;
        setData(result);
        setState("ready");
      })
      .catch(() => {
        if (active) setState("error");
      });
    return () => {
      active = false;
    };
  }, [organizationId]);

  const items = data?.notifications ?? [];
  const today = dayKey(now);
  const yesterday = dayKey(now - 86_400_000);
  const weekAgo = dayKey(now - 6 * 86_400_000);
  const available = filters.filter((option) => !option.managersOnly || data?.canManage);
  const selected = available.find((option) => option.value === filter) ?? available[0];
  const visible = items.filter((item) =>
    selected.value === "action"
      ? item.needsAction
      : !selected.kinds || selected.kinds.includes(item.kind),
  );
  const groups = new Map<string, WorkspaceNotification[]>();
  for (const item of visible) {
    const key = dayKey(item.at);
    groups.set(key, [...(groups.get(key) ?? []), item]);
  }
  const count = (...kinds: NotificationKind[]) =>
    items.filter((item) => kinds.includes(item.kind)).length;

  return (
    <>
      <PageHeading
        eyebrow="Workspace activity"
        title="Notifications"
        description="Uploads, review decisions, requests and expiry alerts from the last 30 days."
      />

      <div className="grid gap-2.5 pt-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Needs action"
          value={items.filter((item) => item.needsAction).length}
          note="Waiting on you or a subcontractor"
          icon={TriangleAlert}
          highlight
        />
        <StatCard
          label="This week"
          value={items.filter((item) => dayKey(item.at) >= weekAgo).length}
          note="Notifications in the last 7 days"
          icon={BellRing}
        />
        <StatCard
          label="Uploads"
          value={count("upload")}
          note="Documents received in 30 days"
          icon={FileUp}
        />
        <StatCard
          label="Expiry alerts"
          value={count("reminder", "expired")}
          note="Reminders and expired evidence"
          icon={Clock3}
        />
      </div>

      <section className={cn(documentPanel, "mt-4")}>
        <SectionHeader
          title="Activity feed"
          note="Newest first. Only activity in this workspace that you are allowed to see."
        />
        <div
          role="tablist"
          aria-label="Notification type"
          className="flex flex-wrap gap-1.5 px-5 pb-4"
        >
          {available.map((option) => (
            <button
              key={option.value}
              type="button"
              role="tab"
              aria-selected={selected.value === option.value}
              onClick={() => setFilter(option.value)}
              className={cn(
                "rounded-full border-[0.667px] px-3 py-1 text-[11px] leading-[16.5px] font-semibold",
                selected.value === option.value
                  ? "border-accent/40 bg-accent/10 text-accent"
                  : "border-foreground/10 bg-foreground/[0.04] text-muted hover:text-foreground",
              )}
            >
              {option.label}
            </button>
          ))}
        </div>

        {state !== "ready" || !visible.length ? (
          <p
            role={state === "error" ? "alert" : "status"}
            className="text-muted border-foreground/[0.06] border-t-[0.667px] px-5 py-12 text-center text-[12px] leading-[18px]"
          >
            {state === "loading"
              ? "Loading notifications…"
              : state === "error"
                ? "Notifications could not be loaded. Refresh the page to try again."
                : "No notifications in the last 30 days."}
          </p>
        ) : (
          [...groups].map(([key, group]) => (
            <div key={key} className="border-foreground/[0.06] border-t-[0.667px]">
              <h3 className="text-muted px-5 pt-3 text-[9px] leading-[13.5px] font-semibold tracking-[1.08px] uppercase">
                {dayLabel(key, today, yesterday)}
              </h3>
              <ul aria-label={`Notifications ${dayLabel(key, today, yesterday)}`}>
                {group.map((item) => (
                  <NotificationRow key={item.id} item={item} basePath={basePath} />
                ))}
              </ul>
            </div>
          ))
        )}
      </section>
    </>
  );
}
