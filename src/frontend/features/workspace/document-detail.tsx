"use client";

import Link from "next/link";
import { Check, FileText, X } from "lucide-react";
import { EmptyState } from "@/frontend/components/shared/empty-state";
import { StatusBadge } from "@/frontend/features/workspace/data-grid";
import type { MockDocument } from "@/frontend/features/workspace/workspace-state";

const panel = "rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5";

export function DocumentDetail({
  doc,
  basePath,
  onAccept,
  onReject,
}: {
  doc: MockDocument;
  basePath: string;
  onAccept: () => void;
  onReject: () => void;
}) {
  return (
    <>
      <Link href={`${basePath}/documents`} className="mb-5 inline-block text-body-small text-[var(--muted)]">
        ← Back to documents
      </Link>
      <div className="workspace-page-heading">
        <div>
          <p className="eyebrow">{doc.ownerType.toUpperCase()} EVIDENCE</p>
          <h1>{doc.type}</h1>
          <p>{doc.owner}</p>
          <div className="mt-3 flex flex-wrap items-center gap-3 text-body-small text-[var(--muted)]">
            <StatusBadge status={doc.status} />
            <span>Expiry: {doc.expiry || "-"}</span>
          </div>
        </div>
        {doc.status === "Awaiting Review" && (
          <div className="flex gap-2">
            <button type="button" onClick={onAccept} className="rounded-xl bg-[var(--accent)] px-4 py-3 text-body-small font-semibold text-[#061626]">
              <Check size={15} className="mr-2 inline" />Accept
            </button>
            <button type="button" onClick={onReject} className="rounded-xl border border-red-900 bg-red-950/30 px-4 py-3 text-body-small text-red-400">
              <X size={15} className="mr-2 inline" />Reject
            </button>
          </div>
        )}
      </div>
      <div className="grid items-start gap-3 lg:grid-cols-[7fr_5fr]">
        <section className={panel}>
          <h2 className="text-card-title font-semibold">File preview</h2>
          {doc.filename ? (
            <p className="mt-3 text-body-small text-[var(--muted)]"><FileText size={14} className="mr-2 inline text-[var(--accent)]" />{doc.filename}</p>
          ) : (
            <EmptyState className="mt-4" title="No file available" description="An uploaded document preview will appear here." />
          )}
        </section>
        <div className="space-y-3">
          <section className={panel}>
            <h2 className="text-card-title font-semibold">Document details</h2>
            <dl className="mt-4 grid grid-cols-2 gap-4">
              {[["Document type", doc.type], ["Owner", doc.owner], ["Submitted", doc.uploaded || "-"], ["Expiry", doc.expiry || "-"], ["Status", doc.status], ["Review note", doc.reason || "-"]].map(([label, value]) => (
                <div key={label}><dt className="text-caption text-[var(--muted)] uppercase">{label}</dt><dd className="mt-1 text-body-small">{value}</dd></div>
              ))}
            </dl>
          </section>
          <section className={panel}>
            <h2 className="text-card-title font-semibold">Expiry reminders</h2>
            <EmptyState className="mt-4" title="No reminders scheduled" description="Reminder dates will appear here when expiry data is available." />
          </section>
        </div>
      </div>
      <section className={`${panel} mt-4`}>
        <h2 className="text-card-title font-semibold">Review &amp; activity history</h2>
        <EmptyState className="mt-4" title="No activity recorded" description="Review decisions and updates will appear here." />
      </section>
    </>
  );
}

export function DocumentDetailUnavailable({ basePath }: { basePath: string }) {
  return (
    <>
      <Link href={`${basePath}/documents`} className="mb-5 inline-block text-body-small text-[var(--muted)]">
        ← Back to documents
      </Link>
      <div className="workspace-page-heading">
        <div>
          <p className="eyebrow">DOCUMENT EVIDENCE</p>
          <h1>Document details</h1>
          <p>Document records are not connected to this workspace yet.</p>
        </div>
      </div>
      <div className="grid items-start gap-3 lg:grid-cols-[7fr_5fr]">
        <section className={panel}>
          <h2 className="text-card-title font-semibold">File preview</h2>
          <EmptyState className="mt-4" title="Document data unavailable" description="File previews will appear here when document storage is connected." />
        </section>
        <div className="space-y-3">
          <section className={panel}>
            <h2 className="text-card-title font-semibold">Document details</h2>
            <EmptyState className="mt-4" title="No document record loaded" description="Details and review status will appear here when document records are available." />
          </section>
          <section className={panel}>
            <h2 className="text-card-title font-semibold">Expiry reminders</h2>
            <EmptyState className="mt-4" title="Reminder data unavailable" description="Reminder dates will appear here when expiry data is connected." />
          </section>
        </div>
      </div>
      <section className={`${panel} mt-4`}>
        <h2 className="text-card-title font-semibold">Review &amp; activity history</h2>
        <EmptyState className="mt-4" title="Activity data unavailable" description="Review decisions and updates will appear here when document activity is connected." />
      </section>
    </>
  );
}
