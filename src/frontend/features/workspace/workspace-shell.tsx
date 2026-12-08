"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState, type ReactNode } from "react";
import {
  ArrowLeftRight,
  Bell,
  Building2,
  CalendarClock,
  ChartNoAxesCombined,
  CheckSquare,
  ChevronDown,
  ClipboardList,
  CreditCard,
  FileText,
  HardHat,
  LayoutDashboard,
  LogOut,
  Menu,
  Send,
  Settings,
  Shield,
  UserRound,
  Users,
  X,
} from "lucide-react";
// import { ThemeToggle } from "@/frontend/components/shared/theme-toggle";
import { SignOutDialog } from "@/frontend/components/shared/sign-out-dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/frontend/components/ui/dropdown-menu";
import { getActiveWorkspaceNavHref } from "./workspace-navigation";

type Role = "contractor" | "reviewer" | "subcontractor";
const contractorNav = [
  { label: "Overview", href: "", icon: LayoutDashboard },
  { label: "Subcontractors", href: "subcontractors", icon: Building2 },
  { label: "Workers", href: "workers", icon: HardHat },
  { label: "Documents", href: "documents", icon: FileText },
  { label: "Expiry", href: "documents/expiry", icon: CalendarClock },
  { label: "Review Queue", href: "documents/review", icon: ClipboardList },
  { label: "Requests", href: "requests", icon: Send },
  { label: "Checklists", href: "compliance", icon: CheckSquare },
  { label: "Reports", href: "reports", icon: ChartNoAxesCombined },
];
const organizationNav = [
  { label: "Team", href: "team", icon: Users },
  { label: "Billing", href: "billing", icon: CreditCard },
  { label: "Settings", href: "settings", icon: Settings },
];
const reviewerNav = [
  { label: "Overview", href: "", icon: LayoutDashboard },
  { label: "Documents", href: "documents", icon: FileText },
  { label: "Review Queue", href: "documents/review", icon: ClipboardList },
];
const subcontractorNav = [
  { label: "Overview", href: "", icon: LayoutDashboard },
  { label: "Documents", href: "requests", icon: FileText },
  { label: "Workers", href: "workers", icon: HardHat },
];
const profileNav = [{ label: "My Profile", href: "profile", icon: Shield }];
const roleNames: Record<Role, string> = {
  contractor: "Contractor Admin",
  reviewer: "Staff Reviewer",
  subcontractor: "Subcontractor",
};

export function WorkspaceShell({
  role,
  path,
  children,
  basePath,
  workspaceName,
  userName,
  isWorkspaceOwner = false,
}: {
  role: Role;
  path?: string[];
  children: ReactNode;
  basePath: string;
  workspaceName?: string;
  userName?: string | null;
  isWorkspaceOwner?: boolean;
}) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [signOutOpen, setSignOutOpen] = useState(false);
  const pathname = usePathname();
  const rolePath = basePath;
  const current = path?.join("/") ?? pathname.slice(rolePath.length).replace(/^\//, "");
  const name = userName || "Signed-in user";
  const tenant = workspaceName || "-";
  const showProfile = role === "subcontractor" || (role === "contractor" && isWorkspaceOwner);
  const groups =
    role === "subcontractor"
      ? [
          { title: "WORKSPACE", items: subcontractorNav },
          { title: "ACCOUNT", items: profileNav },
        ]
      : role === "reviewer"
        ? [{ title: "WORKSPACE", items: reviewerNav }]
        : [
            { title: "WORKSPACE", items: contractorNav },
            ...(isWorkspaceOwner ? [{ title: "ORGANISATION", items: organizationNav }] : []),
            ...(showProfile ? [{ title: "ACCOUNT", items: profileNav }] : []),
          ];
  const activeHref = getActiveWorkspaceNavHref(
    current,
    groups.flatMap((group) => group.items.map((item) => item.href)),
  );
  return (
    <div className="lg:pl-dashboard-sidebar min-h-screen bg-[var(--background)] text-[var(--foreground)]">
      <aside
        className={`${mobileOpen ? "translate-x-0" : "-translate-x-full"} w-dashboard-sidebar fixed inset-y-0 left-0 z-40 flex flex-col border-r border-[var(--border)] bg-[#04121f] transition-transform lg:translate-x-0`}
      >
        <div className="h-dashboard-header flex items-center justify-between border-b border-[var(--border)] px-6">
          <Link href={rolePath} aria-label="ECOMPEE workspace home">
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
            type="button"
            onClick={() => setMobileOpen(false)}
            aria-label="Close menu"
          >
            <X size={18} />
          </button>
        </div>
        <nav
          aria-label="Workspace navigation"
          className="dashboard-sidebar-scroll min-h-0 flex-1 overflow-y-auto overscroll-contain px-2 py-4"
        >
          {groups.map((group) => (
            <div key={group.title} className="mb-5">
              <p className="text-caption px-3 pb-2 tracking-[.15em] text-slate-500">
                {group.title}
              </p>
              {group.items.map(({ label, href, icon: Icon }) => {
                const active = href === activeHref;
                return (
                  <Link
                    key={href}
                    href={href ? `${rolePath}/${href}` : rolePath}
                    onClick={() => setMobileOpen(false)}
                    aria-current={active ? "page" : undefined}
                    className={`min-h-dashboard-nav-item text-navigation flex items-center gap-4 rounded-xl px-5 py-3 ${active ? "border-l-2 border-[var(--accent)] bg-green-950/70 text-white" : "text-[var(--muted)] hover:bg-[var(--surface)]"}`}
                  >
                    <Icon
                      className={`size-dashboard-icon ${active ? "text-[var(--accent)]" : ""}`}
                    />
                    <span className="flex-1">{label}</span>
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
            <small className="text-metadata text-[var(--accent)]">{roleNames[role]}</small>
          </span>
        </div>
      </aside>
      {mobileOpen && (
        <button
          className="fixed inset-0 z-30 bg-black/60 md:hidden"
          type="button"
          aria-label="Close menu"
          onClick={() => setMobileOpen(false)}
        />
      )}
      <header className="min-h-dashboard-header flex items-center justify-between gap-3 border-b border-[var(--border)] px-4 md:px-6">
        <div className="flex min-w-0 items-center gap-3">
          <button
            className="lg:hidden"
            type="button"
            onClick={() => setMobileOpen(true)}
            aria-label="Open menu"
            aria-expanded={mobileOpen}
          >
            <Menu size={20} />
          </button>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <button
                type="button"
                aria-label={`Workspace menu: ${tenant}`}
                className="text-body-small flex min-w-0 items-center gap-2 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 py-2 hover:bg-[var(--surface-raised)]"
              >
                <Building2 size={15} className="shrink-0 text-[var(--accent)]" />
                <span className="truncate">{tenant}</span>
                <ChevronDown size={12} />
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="start" className="w-64">
              <div className="px-3 py-2">
                <p className="text-metadata text-[var(--muted)]">Current workspace</p>
                <p className="text-body-small mt-1 truncate font-semibold">{tenant}</p>
                <p className="text-metadata mt-1 text-[var(--accent)]">{roleNames[role]}</p>
              </div>
              <div className="my-1 border-t border-[var(--border)]" />
              <DropdownMenuItem asChild>
                <Link href="/workspace?choose=1" className="flex items-center gap-2">
                  <ArrowLeftRight size={15} className="text-[var(--accent)]" />
                  Switch workspace
                </Link>
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
          <span className="text-metadata hidden rounded-full bg-green-950/60 px-3 py-1 text-[var(--accent)] sm:inline">
            {roleNames[role]}
          </span>
        </div>
        <div className="flex items-center gap-2">
          {isWorkspaceOwner && (
            <Link
              href={`${rolePath}/notifications`}
              aria-label="Notifications"
              className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-2.5"
            >
              <Bell size={16} />
            </Link>
          )}
          {/* <ThemeToggle /> */}
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <button
                type="button"
                aria-label={`Account menu: ${name}`}
                className="text-body-small flex items-center gap-2 rounded-xl border border-[var(--border)] bg-[var(--surface)] p-1 pr-3 hover:bg-[var(--surface-raised)]"
              >
                <span className="text-metadata flex h-7 w-7 items-center justify-center rounded-full bg-[var(--accent)] text-[#061626]">
                  {name.slice(0, 2).toUpperCase()}
                </span>
                <span className="hidden sm:inline">{name}</span>
                <ChevronDown size={12} />
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-60">
              <div className="px-3 py-2">
                <p className="text-body-small truncate font-semibold">{name}</p>
                <p className="text-metadata mt-1 text-[var(--muted)]">{roleNames[role]}</p>
              </div>
              <div className="my-1 border-t border-[var(--border)]" />
              {showProfile && (
                <DropdownMenuItem asChild>
                  <Link href={`${rolePath}/profile`} className="flex items-center gap-2">
                    <UserRound size={15} className="text-[var(--accent)]" />
                    My profile
                  </Link>
                </DropdownMenuItem>
              )}
              <DropdownMenuItem
                onSelect={() => setSignOutOpen(true)}
                className="flex items-center gap-2 text-[var(--danger)] focus:text-[var(--danger)]"
              >
                <LogOut size={15} />
                Sign out
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
          <SignOutDialog open={signOutOpen} onOpenChange={setSignOutOpen} trigger={null} />
        </div>
      </header>
      <main className="workspace-content mx-auto max-w-[1400px]">{children}</main>
    </div>
  );
}
