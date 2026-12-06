"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useState, type ReactNode } from "react";
import {
  Activity,
  Building2,
  ChevronDown,
  ChevronRight,
  CircleCheck,
  ClipboardList,
  CreditCard,
  FileText,
  Gauge,
  Menu,
  Search,
  ShieldCheck,
  SlidersHorizontal,
  UserRound,
  UsersRound,
  X,
} from "lucide-react";
// import { ThemeToggle } from "@/frontend/components/shared/theme-toggle";
import { EmptyState } from "@/frontend/components/shared/empty-state";
import { SignOutDialog } from "@/frontend/components/shared/sign-out-dialog";
import { AdminSettings } from "./admin-settings";
import { AdminUsers } from "./admin-users";
import { AccountProfile } from "@/frontend/features/account/account-profile";
import { listAuditLog, type AuditLogRow } from "@/frontend/services/platform-settings";
import {
  auditActions,
  auditCategories,
  auditRanges,
  auditTargetTypes,
  type AuditRange,
} from "@/shared/constants/audit";

const navigation = [
  {
    group: "PLATFORM",
    items: [
      ["Admin Dashboard", "", Gauge],
      ["Customers", "customers", Building2],
      ["Users & Roles", "users", UsersRound],
      ["Subscriptions & Plans", "subscriptions", CreditCard],
      ["Document Status", "document-status", FileText],
    ],
  },
  {
    group: "CONFIGURATION",
    items: [
      ["Platform Settings", "settings", SlidersHorizontal],
      ["Audit Logs", "audit-logs", ClipboardList],
    ],
  },
  { group: "ACCOUNT", items: [["My Profile", "profile", UserRound]] },
] as const;
const organizations: string[][] = [];
const card =
  "rounded-dashboard-card border border-[var(--border)] bg-[var(--surface)] p-dashboard-card";
const input =
  "h-dashboard-control w-full rounded-xl border border-[var(--border)] bg-[var(--surface-raised)] px-3 text-body-small text-[var(--foreground)] outline-none focus:border-[var(--accent)]";
const label =
  "mb-2 block text-metadata font-semibold tracking-[0.12em] text-[var(--muted)] uppercase";
const button =
  "inline-flex items-center justify-center gap-2 rounded-xl bg-[var(--accent)] px-4 py-2 text-body-small font-semibold text-[#061626]";

function Heading({
  title,
  description,
  eyebrow = "PLATFORM ADMINISTRATION",
  children,
}: {
  title: string;
  description: string;
  eyebrow?: string;
  children?: ReactNode;
}) {
  return (
    <div className="mb-5 flex flex-wrap items-end justify-between gap-4">
      <div>
        <p className="text-body-small mb-2 font-semibold tracking-[0.13em] text-[var(--muted)]">
          {eyebrow}
        </p>
        <h1 className="text-dashboard-title">{title}</h1>
        <p className="text-body mt-3 max-w-[670px] leading-6 text-[var(--muted)]">{description}</p>
      </div>
      {children}
    </div>
  );
}
function Metric({
  name,
  value,
  detail,
  featured,
}: {
  name: string;
  value: string | number;
  detail?: string;
  featured?: boolean;
}) {
  return (
    <div className={`${card} min-h-[120px] ${featured ? "border-[#275c18] bg-[#0d2827]" : ""}`}>
      <div className="flex items-center justify-between">
        <span className="text-metadata font-semibold tracking-[0.12em] text-[var(--muted)] uppercase">
          {name}
        </span>
        <span className="rounded-xl bg-[var(--surface-raised)] p-2 text-[var(--accent)]">
          <Activity size={15} />
        </span>
      </div>
      <strong className="text-kpi mt-3 block">{value}</strong>
      {detail && <p className="text-body-small mt-1 text-[var(--muted)]">{detail}</p>}
    </div>
  );
}
function Tag({ value }: { value: string }) {
  const green = value === "Active";
  const red = value === "Suspended" || value === "Past due";
  return (
    <span
      className={`text-chip inline-flex rounded-full border px-2 py-1 ${green ? "border-green-900 bg-green-900/30 text-[#70f000]" : red ? "border-red-900 bg-red-900/25 text-red-400" : "border-yellow-900 bg-yellow-900/25 text-amber-400"}`}
    >
      ● &nbsp;{value}
    </span>
  );
}
function Panel({
  title,
  subtitle,
  children,
  className = "",
}: {
  title: string;
  subtitle?: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section className={`${card} ${className}`}>
      <h2 className="text-card-title font-semibold">{title}</h2>
      {subtitle && <p className="text-body-small mt-2 leading-5 text-[var(--muted)]">{subtitle}</p>}
      {children}
    </section>
  );
}
function Bars({
  horizontal = false,
  values = [0, 0, 0],
  labels = ["Starter", "Professional", "Enterprise / Managed"],
}: {
  horizontal?: boolean;
  values?: number[];
  labels?: string[];
}) {
  const colors = ["#70f000", "#5199e3", "#efb32d", "#a78cf3", "#5199e3", "#5199e3"];
  if (values.every((value) => value === 0)) {
    return (
      <EmptyState
        title="No records found"
        description="There is no platform data to chart yet."
        className="mt-4"
      />
    );
  }
  return horizontal ? (
    <div className="mt-5 space-y-3">
      {values.map((v, i) => (
        <div
          key={labels[i]}
          className="text-metadata grid grid-cols-[105px_1fr] items-center gap-2 text-[var(--muted)]"
        >
          <span className="text-right">{labels[i]}</span>
          <span
            className="h-6 rounded-r-md"
            style={{ width: `${v * 12}%`, backgroundColor: colors[i] }}
          />
        </div>
      ))}
    </div>
  ) : (
    <div className="mt-4 flex h-52 items-end justify-around border-b border-dashed border-[var(--border)] px-5">
      {values.map((v, i) => (
        <div key={labels[i]} className="flex h-full flex-1 flex-col items-center justify-end gap-2">
          <div
            className="w-12 max-w-[65%] rounded-t-md"
            style={{ height: `${v * 23}%`, backgroundColor: colors[i] }}
          />
          <span className="text-metadata pb-1 text-center text-[var(--muted)]">{labels[i]}</span>
        </div>
      ))}
    </div>
  );
}
function Table({ columns, rows }: { columns: string[]; rows: ReactNode[][] }) {
  return (
    <div className="mt-4 overflow-x-auto">
      <table className="text-body-small w-full min-w-[650px] text-left">
        <thead>
          <tr className="border-b border-[var(--border)]">
            {columns.map((c) => (
              <th
                key={c}
                className="text-caption px-1 py-3 font-semibold tracking-[0.1em] text-[var(--muted)] uppercase"
              >
                {c}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.length === 0 ? (
            <tr>
              <td colSpan={columns.length} className="px-1 py-4">
                <EmptyState />
              </td>
            </tr>
          ) : (
            rows.map((row, i) => (
              <tr key={i} className="border-b border-[var(--border)]/50">
                {row.map((cell, j) => (
                  <td key={j} className="text-body-small px-1 py-4 text-[var(--muted)]">
                    {cell}
                  </td>
                ))}
              </tr>
            ))
          )}
        </tbody>
      </table>
    </div>
  );
}
function Filter({
  placeholder,
  value,
  onChange,
}: {
  placeholder: string;
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <div className="relative flex-1">
      <Search size={14} className="absolute top-3 left-3 text-[var(--muted)]" />
      <input
        className={`${input} pl-9`}
        placeholder={placeholder}
        value={value}
        onChange={(e) => onChange(e.target.value)}
      />
    </div>
  );
}
function Choice({
  values,
  value,
  onChange,
}: {
  values: string[];
  value?: string;
  onChange?: (value: string) => void;
}) {
  return (
    <select
      className={`${input} min-w-36 flex-1`}
      value={value}
      onChange={onChange ? (e) => onChange(e.target.value) : undefined}
    >
      {values.map((v) => (
        <option key={v}>{v}</option>
      ))}
    </select>
  );
}
function SettingInput({
  title,
  value,
  type = "text",
}: {
  title: string;
  value: string;
  type?: string;
}) {
  return (
    <label className="block">
      <span className={label}>{title}</span>
      <input className={input} defaultValue={value} type={type} disabled />
    </label>
  );
}
function Toggle({
  title,
  description,
}: {
  title: string;
  description: string;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={false}
      disabled
      className="flex w-full cursor-not-allowed items-center justify-between gap-4 border-b border-[var(--border)]/50 py-4 text-left opacity-60"
    >
      <span>
        <strong className="text-body-small block font-medium">{title}</strong>
        <small className="text-metadata mt-1 block text-[var(--muted)]">{description}</small>
      </span>
      <span
        className="flex h-5 w-10 shrink-0 rounded-full bg-slate-600 p-0.5"
      >
        <span className="h-4 w-4 rounded-full bg-white" />
      </span>
    </button>
  );
}

export function AdminScreen({
  path,
  userName,
  userEmail,
}: {
  path: string[];
  userName?: string | null;
  userEmail?: string | null;
}) {
  const page = path[0] ?? "overview";
  const [mobileOpen, setMobileOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [range, setRange] = useState("90 days");
  const [status, setStatus] = useState("All statuses");
  const [plan, setPlan] = useState("All plans");
  const [subscriptionFilter, setSubscriptionFilter] = useState("All");
  const [documentFilter, setDocumentFilter] = useState("All documents");
  const [name, setName] = useState(userName || "Signed-in user");
  const [auditCategory, setAuditCategory] = useState("All actions");
  const [auditLog, setAuditLog] = useState<{
    range: string;
    total: number;
    rows: AuditLogRow[];
    failed?: boolean;
  } | null>(null);
  useEffect(() => {
    if (page !== "audit-logs" || !Object.hasOwn(auditRanges, range)) return;
    let active = true;
    listAuditLog(range as AuditRange)
      .then((result) => {
        if (active) setAuditLog({ range, ...result });
      })
      .catch(() => {
        if (active) setAuditLog({ range, total: 0, rows: [], failed: true });
      });
    return () => {
      active = false;
    };
  }, [page, range]);
  const filtered = organizations.filter(
    (org) =>
      org.join(" ").toLowerCase().includes(query.toLowerCase()) &&
      (page !== "customers" ||
        ((status === "All statuses" || org[2] === status) &&
          (plan === "All plans" || org[3] === plan))),
  );
  const orgRows = filtered.map((org) => [
    <Link
      key={`${org[0]}-name`}
      className="font-semibold text-[var(--foreground)]"
      href={`/admin/customers/${organizations.indexOf(org) + 1}`}
    >
      {org[0]}
      <small className="mt-1 block font-normal text-[var(--muted)]">{org[1]}</small>
    </Link>,
    <Tag key={`${org[0]}-account`} value={org[2]} />,
    org[3],
    <Tag key={`${org[0]}-subscription`} value={org[4]} />,
    org[5],
    org[6],
    <ChevronRight key={`${org[0]}-open`} size={14} />,
  ]);
  const ranges = ["30 days", "90 days", "12 months"];
  let content: ReactNode;
  if (page === "overview") {
    content = (
      <>
        <Heading
          title="Admin Dashboard"
          description="Platform-wide health across customer organisations, users, subscriptions and evidence. Open any number to see the records behind it."
          eyebrow="ECOMPEE PLATFORM ADMINISTRATION"
        >
          <div className="flex items-center gap-1 rounded-xl bg-[var(--surface)] p-1">
            {ranges.map((r) => (
              <button
                key={r}
                onClick={() => setRange(r)}
                className={`text-filter rounded-full px-3 py-2 ${range === r ? "bg-[var(--accent)] text-[#061626]" : "text-[var(--muted)]"}`}
              >
                {r}
              </button>
            ))}
          </div>
        </Heading>
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          {[
            ["Organisations", "—", "Platform data not connected"],
            ["Active", "—", "Platform data not connected"],
            ["Inactive", "—", "Platform data not connected"],
            ["Users", "—", "Platform data not connected"],
            ["Active subscriptions", "—", "Platform data not connected"],
            ["Subcontractors", "—", "Platform data not connected"],
            ["Workers", "—", "Platform data not connected"],
            ["Awaiting review", "—", "Platform data not connected"],
          ].map(([n, v, d]) => (
            <Metric key={n} name={n} value={v} detail={d} featured={n === "Organisations"} />
          ))}
        </div>
        <div className="mt-4 grid gap-3 lg:grid-cols-2">
          <Panel title="User growth" subtitle={`New accounts created per month · last ${range}`}>
            <EmptyState
              title="No records found"
              description="User growth will appear when platform records are available."
              className="mt-4"
            />
          </Panel>
          <Panel
            title="Platform activity"
            subtitle={`Recorded administration and workspace actions · last ${range}`}
          >
            <EmptyState
              title="No records found"
              description="Platform activity will appear when actions are recorded."
              className="mt-4"
            />
          </Panel>
          <Panel title="Plan distribution" subtitle="Customer organisations per plan">
            <Bars />
          </Panel>
          <Panel title="Users by role" subtitle="Across every organisation">
            <EmptyState
              title="No records found"
              description="Role distribution will appear when users are available."
              className="mt-4"
            />
          </Panel>
        </div>
        <div className="mt-4 grid gap-3 lg:grid-cols-3">
          <Panel
            title="Document status overview"
            subtitle="Aggregate counts only — customer evidence remains in its workspace."
          >
            {[
              ["Awaiting Review", "—"],
              ["Missing", "—"],
              ["Expiring Soon", "—"],
              ["Expired", "—"],
              ["Accepted", "—"],
              ["Rejected", "—"],
            ].map(([l, v]) => (
              <div key={l} className="text-body-small mt-3">
                <div className="flex justify-between">
                  <span>{l}</span>
                  <span>{v}</span>
                </div>
                <div className="mt-2 h-1.5 rounded bg-[var(--border)]">
                  <div
                    className="h-full rounded bg-[var(--accent)]"
                    style={{ width: `${v === "—" ? 0 : Number(v) * 2.9}%` }}
                  />
                </div>
              </div>
            ))}
          </Panel>
          <Panel
            title="Upcoming expiries"
            subtitle="Dated evidence approaching renewal across customer workspaces."
          >
            {["Next 30 days", "31–60 days", "61–90 days"].map((x) => (
              <div
                key={x}
                className="text-body-small mt-3 flex justify-between rounded-xl bg-[var(--surface-raised)] p-3"
              >
                <span>{x}</span>
                <strong>—</strong>
              </div>
            ))}
          </Panel>
          <Panel title="Recent platform activity" subtitle="Authorised platform actions">
            <Link
              href="/admin/audit-logs"
              className="text-body-small mt-4 block text-[var(--accent)]"
            >
              View audit log →
            </Link>
            <EmptyState
              title="No records found"
              description="Recorded actions will appear here."
              className="mt-4"
            />
          </Panel>
        </div>
      </>
    );
  } else if (page === "customers") {
    const selected = path[1] ? organizations[Number(path[1]) - 1] : undefined;
    content = selected ? (
      <>
        <Link href="/admin/customers" className="text-body-small mb-6 block text-[var(--muted)]">
          ← Back to customers
        </Link>
        <Heading
          eyebrow="CUSTOMER ORGANISATION"
          title={selected[0]}
          description="Customer account details are not available."
        >
          <Tag value={selected[2]} />
          <button className={button} disabled title="Account service is unavailable">
            {selected[2] === "Suspended" ? "Reactivate account" : "Suspend account"}
          </button>
        </Heading>
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          {[
            ["Users", selected[5]],
            ["Subcontractors", "—"],
            ["Workers", "—"],
            ["Plan", selected[3]],
          ].map(([a, b]) => (
            <Metric key={a} name={a} value={b} />
          ))}
        </div>
        <div className="mt-4 grid gap-3 lg:grid-cols-2">
          <Panel
            title="Account settings"
            subtitle="Plan, subscription state and access for this organisation"
          >
            <div className="mt-4 space-y-4">
              <label className="block">
                <span className={label}>Plan</span>
                <select className={input} defaultValue={selected[3]} disabled>
                  {["Starter", "Professional", "Enterprise"].map((x) => (
                    <option key={x}>{x}</option>
                  ))}
                </select>
              </label>
              <div className="grid gap-3 sm:grid-cols-2">
                <label>
                  <span className={label}>Subscription</span>
                  <select className={input} defaultValue={selected[4]} disabled>
                    {["Trialing", "Active", "Past due", "Canceled"].map((x) => (
                      <option key={x}>{x}</option>
                    ))}
                  </select>
                </label>
                <label>
                  <span className={label}>Account status</span>
                  <select className={input} defaultValue={selected[2]} disabled>
                    {["Trial", "Active", "Suspended"].map((x) => (
                      <option key={x}>{x}</option>
                    ))}
                  </select>
                </label>
              </div>
              <SettingInput title="Renewal date" value="" type="date" />
              <div className="flex gap-2">
                <button className={button} disabled title="Account service is unavailable">
                  Save changes
                </button>
                <button
                  className="text-body-small rounded-xl border border-[var(--border)] bg-[var(--surface-raised)] px-4 py-2"
                  disabled
                >
                  Cancel
                </button>
              </div>
            </div>
          </Panel>
          <Panel title="Users" subtitle="Accounts belonging to this organisation">
            <Link
              href="/admin/users"
              className="text-body-small mt-3 block text-right text-[var(--accent)]"
            >
              Manage users →
            </Link>
            <EmptyState className="mt-3" />
          </Panel>
          <Panel
            title="Recent activity"
            subtitle="Platform actions recorded against this organisation"
          >
            <EmptyState className="mt-3" />
          </Panel>
          <Panel title="Workspace isolation" subtitle="How platform access is limited">
            <p className="text-body-small mt-4 leading-6 text-[var(--muted)]">
              Customer evidence remains inside its own workspace. Platform access is restricted.
            </p>
          </Panel>
        </div>
      </>
    ) : (
      <>
        <Heading
          title="Customers / Organisations"
          description="Every customer account on the platform. Open an organisation for its users, plan, subscription state and activity."
        />
        <Panel
          title="Organisations"
          subtitle={`${filtered.length} of ${organizations.length} shown`}
        >
          <div className="mt-4 flex flex-wrap gap-2">
            <Filter placeholder="Search name or owner email" value={query} onChange={setQuery} />
            <Choice
              values={["All statuses", "Active", "Trial", "Suspended"]}
              value={status}
              onChange={setStatus}
            />
            <Choice
              values={["All plans", "Starter", "Professional", "Enterprise"]}
              value={plan}
              onChange={setPlan}
            />
          </div>
          <Table
            columns={["Organisation", "Account", "Plan", "Subscription", "Users", "Created", ""]}
            rows={orgRows}
          />
        </Panel>
      </>
    );
  } else if (page === "users") {
    content = <AdminUsers />;
  } else if (page === "subscriptions") {
    content = (
      <>
        <Heading
          title="Subscriptions & Plans"
          description="Plan distribution, recurring value and each organisation’s subscription state."
        >
          <Link
            href="/admin/settings"
            className="text-body-small rounded-xl border border-[var(--border)] px-4 py-2"
          >
            Edit plans
          </Link>
        </Heading>
        <div className="grid gap-3 md:grid-cols-3">
          {[
            ["Starter", "—"],
            ["Professional", "—"],
            ["Enterprise / Managed", "—"],
          ].map(([a, b]) => (
            <div key={a} className={card}>
              <span className="text-body-small">{a}</span>
              <strong className="text-kpi mt-2 block">{b}</strong>
              <small className="text-[var(--muted)]">Plan price not configured</small>
            </div>
          ))}
        </div>
        <div className="mt-4 grid gap-3 lg:grid-cols-2">
          <Panel title="Plan distribution" subtitle="Customer organisations per plan">
            <Bars />
          </Panel>
          <Panel title="Recurring value" subtitle="Monthly subscription value">
            <strong className="text-kpi mt-4 block">—</strong>
            <p className="text-body-small mt-4 text-[var(--muted)]">
              Billing data is not connected to this screen.
            </p>
          </Panel>
        </div>
        <Panel
          title="Customer subscriptions"
          subtitle={`${organizations.length} organisations`}
          className="mt-4"
        >
          <div className="mt-3 flex flex-wrap gap-2">
            {["All", "Active", "Trialing", "Past due", "Canceled"].map((x) => (
              <button
                key={x}
                onClick={() => setSubscriptionFilter(x)}
                className={`text-filter rounded-full px-3 py-2 ${x === subscriptionFilter ? "bg-[var(--accent)] text-[#061626]" : "bg-[var(--surface-raised)] text-[var(--muted)]"}`}
              >
                {x}
              </button>
            ))}
          </div>
          <Table
            columns={["Organisation", "Plan", "Subscription", "Renewal", "Account"]}
            rows={organizations
              .filter((o) => subscriptionFilter === "All" || o[4] === subscriptionFilter)
              .map((o) => [
                <Link
                  key={o[0]}
                  className="text-[var(--foreground)]"
                  href={`/admin/customers/${organizations.indexOf(o) + 1}`}
                >
                  {o[0]} →
                </Link>,
                <select
                  key={`${o[0]}-plan`}
                  aria-label={`Plan for ${o[0]}`}
                  className={input}
                  defaultValue={o[3]}
                >
                  {["Starter", "Professional", "Enterprise"].map((x) => (
                    <option key={x}>{x}</option>
                  ))}
                </select>,
                <select
                  key={`${o[0]}-subscription`}
                  aria-label={`Subscription for ${o[0]}`}
                  className={input}
                  defaultValue={o[4]}
                >
                  {["Active", "Trialing", "Past due", "Canceled"].map((x) => (
                    <option key={x}>{x}</option>
                  ))}
                </select>,
                o[6],
                <Tag key={`${o[0]}-account`} value={o[2]} />,
              ])}
          />
        </Panel>
      </>
    );
  } else if (page === "document-status") {
    content = (
      <>
        <Heading
          eyebrow="PLATFORM OVERVIEW"
          title="Document status by organisation"
          description="Where every tracked document sits across customer workspaces."
        />
        <div className="gap-dashboard-gap grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4">
          {[
            ["All documents", "—"],
            ["Awaiting review", "—"],
            ["Missing", "—"],
            ["Expiring", "—"],
            ["Expired", "—"],
            ["Accepted", "—"],
            ["Rejected", "—"],
          ].map(([a, b]) => (
            <button
              key={a}
              type="button"
              onClick={() => setDocumentFilter(a)}
              className={`${card} min-h-[76px] !p-3 text-left ${documentFilter === a ? "border-[#275c18] bg-[#0d2827]" : ""}`}
            >
              <span className="text-metadata block font-semibold tracking-[.06em] text-[var(--muted)] uppercase">
                {a}
              </span>
              <strong className="text-kpi mt-2 block">{b}</strong>
            </button>
          ))}
        </div>
        <Panel
          title={documentFilter === "All documents" ? "All statuses" : documentFilter}
          subtitle={`${organizations.length} organisations with documents`}
          className="mt-4"
        >
          <div className="mt-3 max-w-[250px] sm:ml-auto">
            <Filter placeholder="Search organisation" value={query} onChange={setQuery} />
          </div>
          <Table
            columns={
              documentFilter === "All documents"
                ? [
                    "Organisation",
                    "Awaiting review",
                    "Missing",
                    "Expiring",
                    "Expired",
                    "Accepted",
                    "Rejected",
                  ]
                : ["Organisation", documentFilter]
            }
            rows={[]}
          />
        </Panel>
      </>
    );
  } else if (page === "audit-logs") {
    const loaded = auditLog?.range === range ? auditLog : null;
    const search = query.trim().toLowerCase();
    const shown = (loaded?.rows ?? []).filter((row) => {
      if (auditCategory !== "All actions" && row.category !== auditCategory) return false;
      if (!search) return true;
      return [
        auditActions[row.action].label,
        auditTargetTypes[row.targetType],
        row.actorName,
        row.organizationName ?? "Platform",
      ]
        .join(" ")
        .toLowerCase()
        .includes(search);
    });
    const metricLabel =
      "text-[11px] leading-[13.75px] font-semibold tracking-[1.43px] text-[var(--muted)] uppercase";
    const metricValue =
      "font-display block text-[30px] leading-[30px] font-semibold tracking-[-0.75px] text-white";
    const metricDetail = "pt-2 text-[11px] leading-[16.5px] text-[var(--muted)]";
    const auditControl =
      "h-9 w-full rounded-xl border border-white/10 bg-white/[.04] text-[11px] text-white outline-none placeholder:text-white/35 focus:border-[#70f000]";
    const auditColumns = [
      ["When", "w-[19.2%]"],
      ["Actor", "w-[15.4%]"],
      ["Action", "w-[23.1%]"],
      ["Target", "w-[17.3%]"],
      ["Note", "w-[25%]"],
    ];
    const metrics = [
      [
        "Recorded actions",
        loaded ? loaded.total : "—",
        range === "All time" ? "All time" : `Last ${range}`,
      ],
      ["Shown", loaded ? shown.length : "—", "Matching the filters below"],
      [
        "Actors",
        loaded ? new Set(shown.map((row) => row.actorName)).size : "—",
        "People who performed an action",
      ],
    ] as const;
    content = (
      <>
        <div className="mb-4">
          <p className="text-[11px] leading-[16.5px] font-semibold tracking-[1.54px] text-[var(--muted)] uppercase">
            Platform administration
          </p>
          <h1 className="font-display pt-2 text-[30px] leading-[37.5px] font-semibold tracking-[-0.75px] text-white">
            Audit Logs
          </h1>
          <p className="max-w-[672px] pt-1.5 text-[14px] leading-[22.75px] text-[var(--muted)]">
            Every authorised platform action, with the actor, target and timestamp. Records are
            append-only.
          </p>
        </div>
        <div className="grid gap-3 sm:grid-cols-3">
          {metrics.map(([name, value, detail], i) => (
            <div
              key={name}
              className={`relative flex min-h-[132px] flex-col overflow-hidden rounded-2xl border p-4 ${i === 0 ? "border-[#70f000]/30 bg-[#70f000]/[.07]" : "border-white/[.07] bg-[var(--surface)]"}`}
            >
              {i === 0 && (
                <span className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-[#70f000]/0 via-[#70f000]/70 to-[#70f000]/0" />
              )}
              <div className="flex items-start justify-between">
                <span className={metricLabel}>{name}</span>
                {i === 0 && (
                  <span className="flex size-8 items-center justify-center rounded-xl bg-[#70f000] text-[#061626]">
                    <ShieldCheck size={16} />
                  </span>
                )}
              </div>
              <div className={`flex flex-1 flex-col pt-4 ${i === 0 ? "" : "justify-end"}`}>
                <strong className={metricValue}>{value}</strong>
                <p className={metricDetail}>{detail}</p>
              </div>
            </div>
          ))}
        </div>
        <section className="mt-4 rounded-2xl border border-white/[.07] bg-[var(--surface)] px-5 pt-5 pb-5 shadow-[0_12px_15px_rgba(0,0,0,0.16),inset_0_1px_0_rgba(255,255,255,0.03)]">
          <h2 className="font-display text-[15px] leading-[22.5px] font-semibold tracking-[-0.375px] text-white">
            Activity
          </h2>
          <p className="mb-3 pt-0.5 text-[12px] leading-[19.5px] text-[var(--muted)]">
            {loaded?.failed
              ? "The audit log could not be loaded. Refresh to try again."
              : loaded
                ? `${shown.length} ${shown.length === 1 ? "entry" : "entries"}${loaded.total > loaded.rows.length ? ` · newest ${loaded.rows.length} of ${loaded.total} loaded` : ""}`
                : "Loading recorded actions…"}
          </p>
          <div className="grid gap-2 lg:grid-cols-[1.4fr_1fr_auto]">
            <div className="relative">
              <Search
                size={14}
                className="absolute top-[11px] left-3 text-[var(--muted)]"
                aria-hidden
              />
              <input
                className={`${auditControl} pr-3.5 pl-9`}
                placeholder="Search action, target, actor or note"
                aria-label="Search audit log"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
              />
            </div>
            <select
              className={`${auditControl} px-4`}
              aria-label="Filter by action"
              value={auditCategory}
              onChange={(e) => setAuditCategory(e.target.value)}
            >
              {["All actions", ...auditCategories].map((v) => (
                <option key={v}>{v}</option>
              ))}
            </select>
            <div className="flex items-center gap-1 rounded-xl border border-white/[.07] bg-white/[.04] p-1">
              {Object.keys(auditRanges).map((x) => (
                <button
                  key={x}
                  type="button"
                  onClick={() => setRange(x)}
                  aria-pressed={range === x}
                  className={`h-7 rounded-2xl px-2.5 text-[10px] leading-[15px] font-semibold whitespace-nowrap ${range === x ? "bg-[#70f000] text-[#061626]" : "text-white/60 hover:text-white"}`}
                >
                  {x}
                </button>
              ))}
            </div>
          </div>
          <div className="mt-3 overflow-x-auto">
            <table className="w-full min-w-[720px] table-fixed text-left">
              <thead>
                <tr className="border-b border-white/[.06]">
                  {auditColumns.map(([name, width]) => (
                    <th
                      key={name}
                      className={`${width} px-1 py-2 pr-3 text-[9px] leading-[13.5px] font-semibold tracking-[1.08px] text-[var(--muted)] uppercase last:pr-1`}
                    >
                      {name}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {shown.length === 0 ? (
                  <tr>
                    <td colSpan={auditColumns.length} className="py-4">
                      <EmptyState />
                    </td>
                  </tr>
                ) : (
                  shown.map((row) => (
                    <tr
                      key={row.id}
                      className="border-b border-white/[.04] align-top last:border-0"
                    >
                      <td className="py-3 pr-3 text-[10px] leading-[15px] text-[var(--muted)]">
                        {new Date(row.occurredAt).toLocaleString("en-GB", {
                          day: "numeric",
                          month: "short",
                          year: "numeric",
                          hour: "2-digit",
                          minute: "2-digit",
                        })}
                      </td>
                      <td className="truncate py-3 pr-3 text-[10px] leading-[15px] text-white/70">
                        {row.actorName}
                      </td>
                      <td className="truncate py-3 pr-3 text-[11px] leading-[16.5px] text-white">
                        {auditActions[row.action].label}
                      </td>
                      <td className="truncate py-3 pr-3 text-[10px] leading-[15px] text-[#70f000]">
                        {row.organizationName ?? "Platform"}
                      </td>
                      <td className="py-3 text-[10px] leading-[15px] text-[var(--muted)]">
                        {auditTargetTypes[row.targetType]}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </section>
      </>
    );
  } else if (page === "settings") {
    content = <AdminSettings section={path[1]} />;
  } else if (page === "profile") {
    content = (
      <>
        <Heading
          eyebrow="PLATFORM ADMINISTRATOR"
          title="My Profile"
          description="Manage your personal details and account password."
        />
        <div className={`${card} mb-4 flex items-center gap-3`}>
          <span className="text-button flex h-12 w-12 items-center justify-center rounded-full bg-[var(--accent)] text-[#061626]">
            {name.slice(0, 2).toUpperCase()}
          </span>
          <div>
            <strong className="text-body">{name}</strong>
            <p className="text-body-small text-[var(--accent)]">Super Admin · ECOMPEE Platform</p>
          </div>
        </div>
        <AccountProfile
          roleLabel="Super Admin"
          initialName={name}
          initialEmail={userEmail}
          onNameChange={setName}
        />
        <Panel title="Notifications" subtitle="Notification preferences" className="mt-4">
          <Toggle title="Review updates" description="When evidence is accepted or rejected" />
          <Toggle
            title="Expiry reminders"
            description="Reminders before a dated document expires"
          />
          <Toggle title="Weekly digest" description="Weekly summary" />
        </Panel>
      </>
    );
  } else {
    content = (
      <Heading title="Page not found" description="Choose a section from the navigation." />
    );
  }
  return (
    <div className="min-h-screen bg-[var(--background)] text-[var(--foreground)] lg:pl-[var(--dashboard-sidebar-width)]">
      <aside
        className={`${mobileOpen ? "translate-x-0" : "-translate-x-full"} fixed inset-y-0 left-0 z-40 flex w-[var(--dashboard-sidebar-width)] flex-col border-r border-[var(--border)] bg-[#04121f] transition-transform lg:translate-x-0`}
      >
        <div className="flex h-[var(--dashboard-header-height)] items-center justify-between border-b border-[var(--border)] px-6">
          <Link href="/admin">
            <Image
              src="/branding/ecompee-logo.png"
              width={1700}
              height={400}
              alt="ECOMPEE"
              className="w-[175px]"
              priority
            />
          </Link>
          <button
            className="lg:hidden"
            onClick={() => setMobileOpen(false)}
            aria-label="Close menu"
          >
            <X size={18} />
          </button>
        </div>
        <nav className="dashboard-sidebar-scroll min-h-0 flex-1 overflow-y-auto overscroll-contain px-2 py-4">
          {navigation.map((group) => (
            <div key={group.group} className="mb-5">
              <p className="text-caption px-3 pb-2 tracking-[0.15em] text-slate-500">
                {group.group}
              </p>
              {group.items.map(([title, href, Icon]) => {
                const active = href ? page === href : page === "overview";
                return (
                  <Link
                    key={title}
                    href={href ? `/admin/${href}` : "/admin"}
                    onClick={() => setMobileOpen(false)}
                    className={`min-h-dashboard-nav-item text-navigation flex items-center gap-4 rounded-xl px-5 py-3 ${active ? "border-l-2 border-[var(--accent)] bg-green-950/70 text-white" : "text-[var(--muted)] hover:bg-[var(--surface)]"}`}
                  >
                    <Icon
                      className={`size-dashboard-icon ${active ? "text-[var(--accent)]" : ""}`}
                    />
                    {title}
                  </Link>
                );
              })}
            </div>
          ))}
        </nav>
        <div className="flex items-center gap-3 border-t border-[var(--border)] p-3">
          <span className="text-body-small flex h-9 w-9 items-center justify-center rounded-full bg-[var(--accent)] font-semibold text-[#061626]">
            {name.slice(0, 2).toUpperCase()}
          </span>
          <span className="min-w-0 flex-1">
            <strong className="text-body-small block truncate">{name}</strong>
            <small className="text-metadata text-[var(--accent)]">Super Admin</small>
          </span>
          <SignOutDialog />
        </div>
      </aside>
      <header className="flex h-[var(--dashboard-header-height)] items-center justify-between gap-3 border-b border-[var(--border)] px-4 md:px-6">
        <div className="flex items-center gap-3">
          <button className="lg:hidden" onClick={() => setMobileOpen(true)} aria-label="Open menu">
            <Menu size={20} />
          </button>
          <span className="text-body-small flex items-center gap-2 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 py-2">
            <Building2 size={15} className="text-[var(--accent)]" /> ECOMPEE Platform{" "}
            <ChevronDown size={12} />
          </span>
          <span className="text-metadata hidden rounded-full bg-green-950/60 px-3 py-1 text-[var(--accent)] sm:flex">
            <CircleCheck size={13} className="mr-1" /> Platform administration
          </span>
        </div>
        <div className="flex items-center gap-2">
          {/* <ThemeToggle /> */}
          <Link
            href="/admin/profile"
            className="text-body-small flex items-center gap-2 rounded-xl border border-[var(--border)] bg-[var(--surface)] p-1 pr-3"
          >
            <span className="text-metadata flex h-7 w-7 items-center justify-center rounded-full bg-[var(--accent)] text-[#061626]">
              {name.slice(0, 2).toUpperCase()}
            </span>
            <span className="hidden sm:inline">{name}</span>
          </Link>
        </div>
      </header>
      <main className="mx-auto max-w-[1400px] px-4 py-6 md:px-6">
        <div className="text-metadata mb-2 text-right text-[var(--muted)]">
          Platform data is not connected to this screen
        </div>
        {content}
      </main>
    </div>
  );
}
