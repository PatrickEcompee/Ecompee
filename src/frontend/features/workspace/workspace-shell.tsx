"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState, type ReactNode } from "react";
import { Activity, Bell, Building2, CalendarClock, ChartNoAxesCombined, CheckSquare, ChevronDown, ClipboardList, CreditCard, FileText, HardHat, LayoutDashboard, LogOut, Menu, Search, Send, Settings, Shield, Users, X } from "lucide-react";
import { ThemeToggle } from "@/frontend/components/shared/theme-toggle";
import { getActiveWorkspaceNavHref } from "./workspace-navigation";

type Role = "contractor" | "reviewer" | "admin";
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
const adminNav = [
  { label: "Overview", href: "", icon: LayoutDashboard },
  { label: "Customers", href: "customers", icon: Building2 },
  { label: "Users & roles", href: "users", icon: Users },
  { label: "Subscriptions", href: "subscriptions", icon: CreditCard },
  { label: "Document status", href: "document-status", icon: FileText },
  { label: "Audit logs", href: "audit-logs", icon: Activity },
  { label: "Platform settings", href: "settings", icon: Settings },
];
const profileNav = [{ label: "My Profile", href: "profile", icon: Shield }];
const roleNames: Record<Role, string> = { contractor: "Contractor Admin", reviewer: "Staff Reviewer", admin: "Super Admin" };

export function WorkspaceShell({ role, path, children, basePath, workspaceName, userName, documents }: { role: Role; path?: string[]; children: ReactNode; basePath?: string; workspaceName?: string; userName?: string | null; documents?: { id: string; type: string; owner: string; status: string }[] }) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [search, setSearch] = useState("");
  const pathname = usePathname();
  const rolePath = basePath ?? `/dev-preview/${role}`;
  const current = path?.join("/") ?? pathname.slice(rolePath.length).replace(/^\//, "");
  const name = userName || "Signed-in user";
  const tenant = workspaceName || (role === "admin" ? "ECOMPEE Platform" : "-");
  const awaiting = documents?.filter(doc => doc.status === "Awaiting Review").length ?? 0;
  const filtered = search.trim() ? (documents ?? []).filter(doc => `${doc.type} ${doc.owner}`.toLowerCase().includes(search.toLowerCase())).slice(0, 5) : [];
  const groups = role === "admin" ? [{ title: "PLATFORM", items: adminNav }, { title: "ACCOUNT", items: profileNav }] : role === "reviewer" ? [{ title: "WORKSPACE", items: reviewerNav }, { title: "ACCOUNT", items: profileNav }] : [{ title: "WORKSPACE", items: contractorNav }, { title: "ORGANISATION", items: organizationNav }, { title: "ACCOUNT", items: profileNav }];
  const activeHref = getActiveWorkspaceNavHref(
    current,
    groups.flatMap(group => group.items.map(item => item.href)),
  );
  return <div className="min-h-screen bg-[var(--background)] text-[var(--foreground)] lg:pl-dashboard-sidebar">
    <aside className={`${mobileOpen ? "translate-x-0" : "-translate-x-full"} fixed inset-y-0 left-0 z-40 flex w-dashboard-sidebar flex-col border-r border-[var(--border)] bg-[#04121f] transition-transform lg:translate-x-0`}>
      <div className="flex h-dashboard-header items-center justify-between border-b border-[var(--border)] px-6"><Link href={rolePath} aria-label="ECOMPEE workspace home"><Image src="/branding/ecompee-logo.png" width={1700} height={400} alt="ECOMPEE" className="w-[175px]" priority/></Link><button className="lg:hidden" type="button" onClick={()=>setMobileOpen(false)} aria-label="Close menu"><X size={18}/></button></div>
      <nav aria-label="Workspace navigation" className="dashboard-sidebar-scroll min-h-0 flex-1 overflow-y-auto overscroll-contain px-2 py-4">{groups.map(group=><div key={group.title} className="mb-5"><p className="px-3 pb-2 text-caption tracking-[.15em] text-slate-500">{group.title}</p>{group.items.map(({label,href,icon: Icon})=>{const active = href === activeHref; return <Link key={href} href={href ? `${rolePath}/${href}` : rolePath} onClick={()=>setMobileOpen(false)} aria-current={active ? "page" : undefined} className={`flex min-h-dashboard-nav-item items-center gap-4 rounded-xl px-5 py-3 text-navigation ${active ? "border-l-2 border-[var(--accent)] bg-green-950/70 text-white" : "text-[var(--muted)] hover:bg-[var(--surface)]"}`}><Icon className={`size-dashboard-icon ${active ? "text-[var(--accent)]" : ""}`}/><span className="flex-1">{label}</span>{documents && href === "documents/review" && <span className="rounded-full bg-green-950 px-2 py-1 text-chip text-[var(--accent)]">{awaiting}</span>}</Link>})}</div>)}</nav>
      <div className="flex items-center gap-3 border-t border-[var(--border)] p-3"><span className="flex h-9 w-9 items-center justify-center rounded-full bg-[var(--accent)] text-body-small font-semibold text-[#061626]">{name.slice(0,2).toUpperCase()}</span><span className="min-w-0 flex-1"><strong className="block truncate text-body-small">{name}</strong><small className="text-metadata text-[var(--accent)]">{roleNames[role]}</small></span>{basePath && <Link href="/api/auth/signout" aria-label="Sign out"><LogOut size={16}/></Link>}</div>
    </aside>
    {mobileOpen && <button className="fixed inset-0 z-30 bg-black/60 md:hidden" type="button" aria-label="Close menu" onClick={()=>setMobileOpen(false)}/>}
    <header className="flex min-h-dashboard-header items-center justify-between gap-3 border-b border-[var(--border)] px-4 md:px-6"><div className="flex min-w-0 items-center gap-3"><button className="lg:hidden" type="button" onClick={()=>setMobileOpen(true)} aria-label="Open menu" aria-expanded={mobileOpen}><Menu size={20}/></button>{basePath ? <Link href="/workspace?choose=1" className="flex min-w-0 items-center gap-2 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-body-small"><Building2 size={15} className="shrink-0 text-[var(--accent)]"/><span className="truncate">{tenant}</span><ChevronDown size={12}/></Link> : <span className="flex items-center gap-2 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-body-small"><Building2 size={15} className="text-[var(--accent)]"/>{tenant}</span>}<span className="hidden rounded-full bg-green-950/60 px-3 py-1 text-metadata text-[var(--accent)] sm:inline">{roleNames[role]}</span></div>
      <div className="flex items-center gap-2">{documents && <div className="relative hidden lg:block"><Search className="absolute top-3 left-3 text-[var(--muted)]" size={14}/><input aria-label="Search documents" placeholder="Search documents" value={search} onChange={e=>setSearch(e.target.value)} className="h-9 w-[230px] rounded-xl border border-[var(--border)] bg-[var(--surface)] pl-9 text-body-small outline-none focus:border-[var(--accent)]"/>{search.trim() && <div className="absolute top-11 right-0 z-20 w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] p-2 shadow-xl">{filtered.length ? filtered.map(doc=><Link key={doc.id} href={`${rolePath}/documents/${doc.id}`} onClick={()=>setSearch("")} className="block rounded-lg px-2 py-2 text-body-small hover:bg-[var(--surface-raised)]">{doc.type}<small className="block text-[var(--muted)]">{doc.owner}</small></Link>) : <span className="block p-2 text-body-small text-[var(--muted)]">No documents found</span>}</div>}</div>}<Link href={`${rolePath}/notifications`} aria-label="Notifications" className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-2.5"><Bell size={16}/></Link><ThemeToggle/><Link href={`${rolePath}/profile`} className="flex items-center gap-2 rounded-xl border border-[var(--border)] bg-[var(--surface)] p-1 pr-3 text-body-small"><span className="flex h-7 w-7 items-center justify-center rounded-full bg-[var(--accent)] text-metadata text-[#061626]">{name.slice(0,2).toUpperCase()}</span><span className="hidden sm:inline">{name}</span><ChevronDown size={12}/></Link></div>
    </header>
    <main className="workspace-content mx-auto max-w-[1400px]">{!basePath && <div className="mb-2 text-right text-metadata text-[var(--muted)]">Development preview · changes reset on refresh</div>}{children}</main>
  </div>;
}
