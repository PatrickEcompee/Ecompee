"use client";

import { Search, UsersRound, UserCheck, MailPlus, UserX } from "lucide-react";
import { EmptyState } from "@/frontend/components/shared/empty-state";

const users: string[][] = [];
const panel =
  "rounded-dashboard-card border border-[var(--border)] bg-[var(--surface)] p-dashboard-card";
const select =
  "h-9 min-w-0 rounded-xl border border-[var(--border)] bg-[#14283a] px-3 text-body-small text-[var(--foreground)]";

export function AdminUsers() {
  const metrics = [
    ["Total users", users.length, "Across all organisations", UsersRound],
    ["Active", users.filter((user) => user[4] === "Active").length, "Can sign in", UserCheck],
    [
      "Invited",
      users.filter((user) => user[4] === "Invited").length,
      "Awaiting acceptance",
      MailPlus,
    ],
    ["Suspended", users.filter((user) => user[4] === "Suspended").length, "Access blocked", UserX],
  ] as const;

  return (
    <>
      <div className="mb-5">
        <p className="text-body-small mb-2 font-semibold tracking-[.13em] text-[var(--muted)]">
          PLATFORM ADMINISTRATION
        </p>
        <h1 className="text-dashboard-title font-[family-name:var(--font-display)] font-semibold tracking-tight">
          Users &amp; Roles
        </h1>
        <p className="text-body mt-3 max-w-[670px] leading-6 text-[var(--muted)]">
          Every user across customer organisations, with their role and account state. Changes are
          recorded in the audit log.
        </p>
      </div>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {metrics.map(([title, value, detail, Icon], index) => (
          <div
            key={title}
            className={`${panel} ${index === 0 ? "border-[#275c18] bg-[#0d2827]" : ""}`}
          >
            <div className="flex items-center justify-between">
              <span className="text-metadata font-semibold tracking-[.12em] text-[var(--muted)] uppercase">
                {title}
              </span>
              <span
                className={`rounded-xl p-2 ${index === 0 ? "bg-[#70f000] text-[#061626]" : "bg-[#14283a] text-[#70f000]"}`}
              >
                <Icon size={16} />
              </span>
            </div>
            <strong className="text-kpi mt-3 block">{value}</strong>
            <p className="text-body-small mt-2 text-[var(--muted)]">{detail}</p>
          </div>
        ))}
      </div>
      <div className="mt-4 grid gap-3 lg:grid-cols-2">
        {["Users by role", "Users by organisation"].map((title) => (
          <section key={title} className={panel}>
            <h2 className="text-card-title font-semibold">{title}</h2>
            <p className="text-body-small mt-2 text-[var(--muted)]">
              Distribution across customer organisations
            </p>
            <EmptyState className="mt-4" />
          </section>
        ))}
      </div>
      <section className={`${panel} mt-4`}>
        <h2 className="text-card-title font-semibold">Users</h2>
        <p className="text-body-small mt-2 text-[var(--muted)]">{users.length} users shown</p>
        <div className="mt-4 grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
          <label className="relative">
            <Search className="absolute top-3 left-3 text-[var(--muted)]" size={14} />
            <input
              aria-label="Search users"
              placeholder="Search name, email or organisation"
              className={`${select} w-full pl-9`}
            />
          </label>
          <select aria-label="Organisation" className={select}>
            <option>All organisations</option>
          </select>
          <select aria-label="Role" className={select}>
            <option>All roles</option>
            <option>Contractor Admin</option>
            <option>Staff Reviewer</option>
            <option>Document Control</option>
            <option>Staff</option>
          </select>
          <select aria-label="Status" className={select}>
            <option>All statuses</option>
            <option>Active</option>
            <option>Invited</option>
            <option>Suspended</option>
          </select>
        </div>
        <div className="mt-4 overflow-x-auto">
          <table className="w-full min-w-[700px] text-left">
            <thead>
              <tr className="border-b border-[var(--border)]">
                {["User", "Organisation", "Role", "Status", "Joined"].map((heading) => (
                  <th
                    key={heading}
                    className="text-caption py-3 tracking-[.1em] text-[var(--muted)] uppercase"
                  >
                    {heading}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              <tr>
                <td colSpan={5} className="py-4">
                  <EmptyState />
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>
    </>
  );
}
