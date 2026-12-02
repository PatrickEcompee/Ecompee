import Image from "next/image";
import Link from "next/link";
import { LayoutDashboard, LogOut } from "lucide-react";
import type { ReactNode } from "react";

export function DashboardFrame({
  title,
  role,
  name,
  children,
}: {
  title: string;
  role: string;
  name?: string | null;
  children: ReactNode;
}) {
  return (
    <div className="min-h-screen bg-[var(--background)] text-[var(--foreground)] md:grid md:grid-cols-[240px_minmax(0,1fr)]">
      <aside className="border-b border-[var(--border)] bg-[var(--surface)] p-5 md:min-h-screen md:border-r md:border-b-0">
        <Link href="/workspace" aria-label="ECOMPEE workspace">
          <Image
            src="/branding/ecompee-logo.png"
            alt="ECOMPEE"
            width={1700}
            height={400}
            className="w-40"
            priority
          />
        </Link>
        <p className="text-metadata mt-8 font-semibold tracking-[0.14em] text-[var(--muted)] uppercase">
          {role}
        </p>
        <div
          aria-current="page"
          className="text-body mt-3 flex items-center gap-3 rounded-lg bg-[var(--surface-raised)] px-3 py-3"
        >
          <LayoutDashboard size={17} aria-hidden="true" /> Overview
        </div>
        <Link
          href="/api/auth/signout"
          className="text-body mt-6 flex items-center gap-3 rounded-lg px-3 py-3 text-[var(--muted)] hover:text-[var(--foreground)]"
        >
          <LogOut size={17} aria-hidden="true" /> Sign out
        </Link>
      </aside>
      <div className="min-w-0">
        <header className="flex min-h-16 flex-wrap items-center justify-between gap-3 border-b border-[var(--border)] px-5 py-4 md:px-8">
          <span className="font-semibold">{title}</span>
          <span className="text-body text-[var(--muted)]">{name || role}</span>
        </header>
        <main className="mx-auto max-w-6xl px-5 py-8 md:px-8 md:py-10">{children}</main>
      </div>
    </div>
  );
}
