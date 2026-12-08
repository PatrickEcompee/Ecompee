"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { toast } from "sonner";
import {
  ArrowLeft,
  CalendarClock,
  CalendarDays,
  Check,
  Clock3,
  Download,
  FileText,
  LockKeyhole,
  PencilLine,
  ShieldCheck,
  UploadCloud,
  UserRound,
  UserRoundCheck,
  X,
  type LucideIcon,
} from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/frontend/components/ui/dialog";
import {
  documentPanel,
  EvidenceStatusBadge,
  formatDocumentDate,
} from "@/frontend/features/workspace/documents-overview";
import { useWorkspaceState } from "@/frontend/features/workspace/workspace-state-provider";
import {
  documentDownloadUrl,
  documentPreviewUrl,
  getEvidenceDocument,
  getPortalEvidenceDocument,
  reviewEvidenceDocument,
  reviewPortalEvidenceDocument,
  updateEvidenceDocumentMetadata,
  type DocumentHistoryEntry,
  type EvidenceDocumentDetail,
  type ReviewDecision,
} from "@/frontend/services/documents";
import { apiRoutes } from "@/shared/routes/api";
import { cn } from "@/shared/utils/cn";
import { businessToday } from "@/shared/utils/dates";

type DialogMode = "accept" | "reject" | "edit";

const sectionTitle =
  "text-foreground text-[15px] leading-[22.5px] font-semibold tracking-[-0.375px]";
const sectionText = "text-muted pt-0.5 text-[12px] leading-[19.5px]";
const fieldLabel =
  "text-muted block pb-1.5 text-[11px] leading-[16.5px] font-semibold tracking-[1.54px] uppercase";
const fieldControl =
  "border-foreground/10 bg-foreground/[0.04] text-foreground placeholder:text-foreground/35 focus:border-accent w-full rounded-xl border-[0.667px] px-3.5 text-[14px] outline-none disabled:opacity-50";
const secondaryButton =
  "border-foreground/10 bg-foreground/[0.06] text-foreground hover:bg-foreground/10 flex h-10 items-center justify-center gap-2 rounded-xl border-[0.667px] px-4 text-[14px] leading-5 font-semibold disabled:opacity-50";
const acceptButton =
  "bg-accent text-accent-foreground hover:bg-accent/90 flex h-10 items-center justify-center gap-2 rounded-xl px-4 text-[14px] leading-5 font-semibold shadow-[0_0_0_1px_rgb(112_240_0/0.25)] disabled:opacity-50";
const rejectButton =
  "flex h-10 items-center justify-center gap-2 rounded-xl border-[0.667px] border-[#f0736b]/30 bg-[#f0736b]/15 px-4 text-[14px] leading-5 font-semibold text-[#ff9a93] hover:bg-[#f0736b]/25 disabled:opacity-50";

function formatSize(bytes: number) {
  return bytes < 1024 * 1024
    ? `${Math.max(1, Math.round(bytes / 1024))} KB`
    : `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}

function ownerLine(document: EvidenceDocumentDetail) {
  return document.workerName
    ? `${document.subcontractorName} · ${document.workerName}`
    : `${document.subcontractorName} · Company evidence`;
}

function documentTitle(document: EvidenceDocumentDetail) {
  return document.workerName
    ? `${document.requirementName} – ${document.workerName}`
    : document.requirementName;
}

function expiryLabel(document: Pick<EvidenceDocumentDetail, "noExpiry" | "expiryDate">) {
  if (document.noExpiry) return "No expiry";
  return document.expiryDate ? formatDocumentDate(document.expiryDate) : "Not set";
}

function DetailItem({
  icon: Icon,
  label,
  value,
}: {
  icon: LucideIcon;
  label: string;
  value: string;
}) {
  return (
    <div className="flex min-w-0 items-start gap-2">
      <Icon size={14} aria-hidden="true" className="text-muted mt-0.5 shrink-0" />
      <div className="min-w-0">
        <p className="text-muted text-[9px] leading-[13.5px] tracking-[0.45px] uppercase">
          {label}
        </p>
        <p className="text-foreground truncate text-[11px] leading-[16.5px]">{value}</p>
      </div>
    </div>
  );
}

function FilePreview({ source, document }: { source: string; document: EvidenceDocumentDetail }) {
  const [state, setState] = useState<"checking" | "ready" | "failed">("checking");

  useEffect(() => {
    let active = true;
    fetch(source, { method: "HEAD", cache: "no-store" })
      .then((response) => {
        if (active) setState(response.ok ? "ready" : "failed");
      })
      .catch(() => {
        if (active) setState("failed");
      });
    return () => {
      active = false;
    };
  }, [source]);

  return (
    <div className="h-[636px] overflow-hidden rounded-xl bg-[#e9edf1] p-5">
      <div className="relative mx-auto flex h-full w-full max-w-[520px] flex-col overflow-hidden rounded-xl bg-white shadow-[0_10px_15px_-3px_rgb(0_0_0/0.1),0_4px_6px_-4px_rgb(0_0_0/0.1)]">
        <div className="flex h-10 shrink-0 items-center justify-between bg-[#061626] px-4">
          <span className="text-[8px] leading-3 font-bold tracking-[1.44px] text-white/80">
            SECURE DOCUMENT PREVIEW
          </span>
          <span className="text-[7px] leading-[10.5px] font-semibold text-[#70f000]">ECOMPEE</span>
        </div>
        <div className="relative flex min-h-0 flex-1 items-center justify-center overflow-hidden">
          {state !== "ready" ? (
            <p
              role={state === "failed" ? "alert" : "status"}
              className="max-w-[280px] px-6 text-center text-[12px] leading-[18px] text-[#526878]"
            >
              {state === "failed"
                ? "The preview could not be loaded. Try Download, or refresh the page."
                : "Loading secure preview…"}
            </p>
          ) : document.contentType === "application/pdf" ? (
            <iframe
              title={`Preview of ${document.fileName}`}
              src={`${source}#toolbar=0&navpanes=0&view=FitH`}
              className="absolute top-0 -left-3 h-[calc(100%+12px)] w-[calc(100%+42px)] border-0 bg-white"
            />
          ) : (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={source}
              alt={`Preview of ${document.fileName}`}
              onError={() => setState("failed")}
              className="max-h-full max-w-full object-contain p-4"
            />
          )}
        </div>
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 flex items-center justify-center overflow-hidden"
        >
          <span className="-rotate-[28deg] text-[54px] leading-[81px] font-bold whitespace-nowrap text-[rgb(6_22_38/0.04)]">
            REVIEW COPY
          </span>
        </div>
      </div>
    </div>
  );
}

const historyCopy: Record<DocumentHistoryEntry["action"], { title: string; icon: LucideIcon }> = {
  submitted: { title: "Submitted", icon: UploadCloud },
  accepted: { title: "Accepted", icon: Check },
  rejected: { title: "Rejected", icon: X },
  metadata_updated: { title: "Details updated", icon: PencilLine },
};

function historyDetail(entry: DocumentHistoryEntry) {
  if (entry.action === "submitted")
    return `${entry.fileName} · Evidence uploaded through secure request link.`;
  if (entry.action === "rejected")
    return [`Reason: ${entry.reason}`, entry.note].filter(Boolean).join(" · ");
  const expiry = entry.noExpiry
    ? "No expiry"
    : entry.expiryDate
      ? `Expiry ${formatDocumentDate(entry.expiryDate)}`
      : "";
  return [expiry, entry.note].filter(Boolean).join(" · ");
}

function ReviewDialog({
  mode,
  organizationId,
  portalId,
  document,
  onClose,
  onSaved,
}: {
  mode: DialogMode | null;
  organizationId: string;
  portalId?: string;
  document: EvidenceDocumentDetail;
  onClose: () => void;
  onSaved: () => void;
}) {
  const [issuer, setIssuer] = useState(document.issuer);
  const [certificateNumber, setCertificateNumber] = useState(document.certificateNumber);
  const [issueDate, setIssueDate] = useState(document.issueDate);
  const [expiryDate, setExpiryDate] = useState(document.expiryDate);
  const [noExpiry, setNoExpiry] = useState(document.noExpiry);
  const [reason, setReason] = useState("");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const today = businessToday();
  const expiryChanged = mode === "accept" || expiryDate !== document.expiryDate;

  const copy = {
    accept: {
      title: "Accept document",
      text: "Record that a human reviewer accepted this evidence.",
      action: "Accept document",
    },
    reject: {
      title: "Reject document",
      text: "Record why this evidence cannot be accepted. The subcontractor can upload a replacement.",
      action: "Reject document",
    },
    edit: {
      title: "Edit document details",
      text: "Correct the details taken from the certificate. The change is kept in the history.",
      action: "Save details",
    },
  }[mode ?? "accept"];

  function validate() {
    if (mode === "reject")
      return reason.trim() ? "" : "Enter a reason for rejecting this document.";
    if (mode === "accept" && !noExpiry && !expiryDate)
      return "Enter the expiry date from the document, or choose No expiry.";
    if (mode === "edit" && document.status === "accepted" && !noExpiry && !expiryDate)
      return "An accepted document needs an expiry date or No expiry.";
    if (!noExpiry && expiryDate && expiryChanged && expiryDate < today)
      return "The expiry date can’t be in the past. If the document has expired, reject it and request a renewed one.";
    if (issueDate && issueDate > today) return "The issue date can’t be in the future.";
    if (issueDate && expiryDate && !noExpiry && issueDate > expiryDate)
      return "The issue date must be before the expiry date.";
    return "";
  }

  async function submit() {
    const problem = validate();
    setError(problem);
    if (problem || !mode) return;
    setBusy(true);
    const metadata = {
      issuer,
      certificateNumber,
      issueDate,
      expiryDate: noExpiry ? "" : expiryDate,
      noExpiry,
    };
    const review = (decision: ReviewDecision) =>
      portalId
        ? reviewPortalEvidenceDocument(portalId, document.id, decision)
        : reviewEvidenceDocument(organizationId, document.id, decision);
    try {
      if (mode === "edit") {
        await updateEvidenceDocumentMetadata(organizationId, document.id, { ...metadata, note });
        toast.success("Document details updated.");
      } else if (mode === "accept") {
        await review({
          decision: "accepted",
          note,
          ...metadata,
        });
        toast.success("Document accepted.");
      } else {
        await review({
          decision: "rejected",
          reason,
          note,
        });
        toast.success("Document rejected.");
      }
      onSaved();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "The decision could not be recorded.");
    } finally {
      setBusy(false);
    }
  }

  const showMetadata = mode === "accept" || mode === "edit";

  return (
    <Dialog open={mode !== null} onOpenChange={(open) => !open && !busy && onClose()}>
      <DialogContent className="bg-surface-raised border-foreground/10 [&>[aria-label='Close_dialog']]:bg-foreground/5 max-h-[calc(100dvh-2rem)] max-w-[560px] overflow-y-auto rounded-2xl border-[0.667px] p-0 shadow-[0_25px_50px_-12px_rgb(0_0_0/0.25)] [&>[aria-label='Close_dialog']]:top-4 [&>[aria-label='Close_dialog']]:right-5 [&>[aria-label='Close_dialog']]:flex [&>[aria-label='Close_dialog']]:size-8 [&>[aria-label='Close_dialog']]:items-center [&>[aria-label='Close_dialog']]:justify-center [&>[aria-label='Close_dialog']]:rounded-2xl [&>[aria-label='Close_dialog']]:p-0">
        <div className="border-foreground/[0.07] border-b-[0.667px] px-5 py-4 pr-16">
          <DialogTitle className="text-foreground font-[family-name:var(--font-display)] text-[16px] leading-6 font-semibold tracking-[-0.32px]">
            {copy.title}
          </DialogTitle>
          <DialogDescription className="text-muted pt-0.5 text-[12px] leading-4">
            {copy.text}
          </DialogDescription>
        </div>
        <div className="px-5 py-4">
          <div className="border-foreground/[0.06] bg-foreground/[0.03] rounded-xl border-[0.667px] p-3">
            <p className="text-foreground text-[11px] leading-[16.5px] font-medium">
              {documentTitle(document)}
            </p>
            <p className="text-muted text-[10px] leading-[15px]">{ownerLine(document)}</p>
          </div>

          {mode === "reject" && (
            <label className="block pt-3">
              <span className={fieldLabel}>Reason (required)</span>
              <textarea
                value={reason}
                maxLength={500}
                onChange={(event) => setReason(event.target.value)}
                placeholder="For example: the certificate has expired or the name does not match"
                className={cn(fieldControl, "min-h-[90px] py-2.5 leading-5")}
              />
            </label>
          )}

          {showMetadata && (
            <div className="grid gap-3 pt-3 sm:grid-cols-2">
              <label className="block">
                <span className={fieldLabel}>Expiry date</span>
                <input
                  type="date"
                  value={noExpiry ? "" : expiryDate}
                  disabled={noExpiry}
                  min={today}
                  onChange={(event) => setExpiryDate(event.target.value)}
                  className={cn(fieldControl, "h-[41.333px] [color-scheme:dark]")}
                />
              </label>
              <label className="flex items-end gap-2 pb-3 sm:pb-3">
                <input
                  type="checkbox"
                  checked={noExpiry}
                  onChange={(event) => setNoExpiry(event.target.checked)}
                  className="accent-accent size-4"
                />
                <span className="text-foreground text-[12px] leading-4">
                  No expiry (lifetime document)
                </span>
              </label>
              <label className="block">
                <span className={fieldLabel}>Issue date (optional)</span>
                <input
                  type="date"
                  value={issueDate}
                  max={today}
                  onChange={(event) => setIssueDate(event.target.value)}
                  className={cn(fieldControl, "h-[41.333px] [color-scheme:dark]")}
                />
              </label>
              <label className="block">
                <span className={fieldLabel}>Issuer (optional)</span>
                <input
                  value={issuer}
                  maxLength={160}
                  onChange={(event) => setIssuer(event.target.value)}
                  placeholder="Who issued it"
                  className={cn(fieldControl, "h-[41.333px]")}
                />
              </label>
              <label className="block sm:col-span-2">
                <span className={fieldLabel}>Certificate number (optional)</span>
                <input
                  value={certificateNumber}
                  maxLength={120}
                  onChange={(event) => setCertificateNumber(event.target.value)}
                  placeholder="Reference printed on the document"
                  className={cn(fieldControl, "h-[41.333px]")}
                />
              </label>
            </div>
          )}

          <label className="block pt-3">
            <span className={fieldLabel}>Reviewer note (optional)</span>
            <textarea
              value={note}
              maxLength={500}
              onChange={(event) => setNote(event.target.value)}
              placeholder="Add a short note for the record"
              className={cn(fieldControl, "min-h-[90px] py-2.5 leading-5")}
            />
          </label>
          <p className="text-muted pt-1.5 text-[10px] leading-[15px]">
            Reviewer, decision and timestamp are recorded automatically.
          </p>
          <p className="text-muted pt-3 text-[10px] leading-[15px]">
            This does not certify legal compliance.
          </p>
          {error && (
            <p role="alert" className="pt-3 text-[12px] leading-4 text-[#f0736b]">
              {error}
            </p>
          )}
        </div>
        <div className="border-foreground/[0.07] flex justify-end gap-2 border-t-[0.667px] px-5 py-4">
          <button type="button" disabled={busy} onClick={onClose} className={secondaryButton}>
            Cancel
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={submit}
            className={mode === "reject" ? rejectButton : acceptButton}
          >
            {busy ? "Saving…" : copy.action}
          </button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

export function DocumentDetail({
  organizationId,
  portalId,
  basePath,
  documentId,
  canReview,
}: {
  organizationId: string;
  portalId?: string;
  basePath: string;
  documentId: string;
  canReview: boolean;
}) {
  const { state: workspace } = useWorkspaceState();
  const [data, setData] = useState<{
    document: EvidenceDocumentDetail;
    history: DocumentHistoryEntry[];
    canReview: boolean;
  } | null>(null);
  const [state, setState] = useState<"loading" | "ready" | "missing" | "error">("loading");
  const [dialog, setDialog] = useState<DialogMode | null>(null);
  const [version, setVersion] = useState(0);

  const load = useCallback(() => setVersion((value) => value + 1), []);

  useEffect(() => {
    let active = true;
    (portalId
      ? getPortalEvidenceDocument(portalId, documentId)
      : getEvidenceDocument(organizationId, documentId)
    )
      .then((result) => {
        if (!active) return;
        setData(result);
        setState("ready");
      })
      .catch((error: unknown) => {
        if (!active) return;
        setState(
          error instanceof Error && "status" in error && error.status === 404 ? "missing" : "error",
        );
      });
    return () => {
      active = false;
    };
  }, [organizationId, portalId, documentId, version]);

  const back = (
    <Link
      href={`${basePath}/${portalId ? "requests" : "documents"}`}
      className="text-muted hover:text-foreground inline-flex items-center gap-1.5 text-[11px] leading-[16.5px]"
    >
      <ArrowLeft size={14} aria-hidden="true" /> Back
    </Link>
  );

  if (state !== "ready" || !data) {
    return (
      <>
        {back}
        <p
          role={state === "loading" ? "status" : "alert"}
          className={cn(documentPanel, "text-muted mt-4 px-5 py-10 text-center text-[12px]")}
        >
          {state === "loading"
            ? "Loading document…"
            : state === "missing"
              ? "This document does not exist in this workspace."
              : "The document could not be loaded. Refresh the page to try again."}
        </p>
      </>
    );
  }

  const { document, history } = data;
  const reviewer = canReview && data.canReview;
  const industry =
    workspace.industries.find((item) => item.value === document.industry)?.label ??
    document.industry;
  const nextAction =
    document.status === "awaiting_review"
      ? "Review the evidence and record a decision. Uploads are never accepted automatically."
      : document.status === "rejected"
        ? "Waiting for a replacement. A new upload returns to the review queue."
        : "No action needed. The decision and history are preserved.";

  return (
    <>
      {back}
      <div className="flex flex-wrap items-end justify-between gap-4 pt-4">
        <div className="min-w-0">
          <p className="text-muted text-[11px] leading-[16.5px] font-semibold tracking-[1.54px] uppercase">
            {[industry, document.ownerType === "worker" ? "Worker evidence" : "Company evidence"]
              .filter(Boolean)
              .join(" · ")}
          </p>
          <h1 className="text-foreground pt-2 font-[family-name:var(--font-display)] text-[30px] leading-[37.5px] font-semibold tracking-[-0.75px]">
            {documentTitle(document)}
          </h1>
          <p className="text-muted pt-1.5 text-[14px] leading-[22.75px]">{ownerLine(document)}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          {reviewer && document.status === "awaiting_review" && (
            <>
              <button type="button" onClick={() => setDialog("accept")} className={acceptButton}>
                <Check size={16} aria-hidden="true" /> Accept
              </button>
              <button type="button" onClick={() => setDialog("reject")} className={rejectButton}>
                <X size={16} aria-hidden="true" /> Reject
              </button>
            </>
          )}
          <a
            href={
              portalId
                ? apiRoutes.portalDocument(portalId, document.id).download()
                : documentDownloadUrl(organizationId, document.id)
            }
            className={secondaryButton}
          >
            <Download size={16} aria-hidden="true" /> Download
          </a>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-3 pt-4">
        <span className="[&>span]:h-7 [&>span]:px-[11px] [&>span]:text-[12px] [&>span]:leading-[18px]">
          <EvidenceStatusBadge status={document.evidenceStatus} />
        </span>
        {(document.noExpiry || document.expiryDate) && (
          <span className="text-muted flex items-center gap-1 text-[11px] leading-[16.5px]">
            <CalendarClock size={14} aria-hidden="true" /> {expiryLabel(document)}
          </span>
        )}
        <span className="text-muted flex items-center gap-1 text-[11px] leading-[16.5px]">
          <LockKeyhole size={14} aria-hidden="true" /> Secure workspace record
        </span>
      </div>

      <div className="grid items-start gap-3 pt-4 lg:grid-cols-[minmax(0,558fr)_minmax(0,414fr)]">
        <section className={cn(documentPanel, "p-5 pt-5")}>
          <h2 className={sectionTitle}>Secure file preview</h2>
          <p className={cn(sectionText, "pb-3")}>
            Only authorised workspace users can open this evidence
          </p>
          <FilePreview
            source={
              portalId
                ? apiRoutes.portalDocument(portalId, document.id).preview()
                : documentPreviewUrl(organizationId, document.id)
            }
            document={document}
          />
          <div className="text-muted flex items-center justify-between gap-3 pt-3 text-[10px] leading-[15px]">
            <span className="flex min-w-0 items-center gap-1.5">
              <ShieldCheck size={14} aria-hidden="true" className="text-accent shrink-0" />
              <span className="truncate">{document.fileName}</span>
            </span>
            <span className="shrink-0">{formatSize(document.size)}</span>
          </div>
        </section>

        <div className="grid gap-3">
          <section className={cn(documentPanel, "p-5")}>
            <div className="flex items-start justify-between gap-3 pb-3">
              <h2 className={sectionTitle}>Document details</h2>
              {reviewer && !portalId && document.status !== "rejected" && (
                <button
                  type="button"
                  onClick={() => setDialog("edit")}
                  className="text-accent flex items-center gap-1 text-[11px] leading-[16.5px] font-semibold"
                >
                  <PencilLine size={12} aria-hidden="true" /> Edit details
                </button>
              )}
            </div>
            <div className="grid grid-cols-2 gap-3">
              <DetailItem
                icon={FileText}
                label="Document type"
                value={document.ownerType === "worker" ? "Worker document" : "Company document"}
              />
              <DetailItem
                icon={UserRound}
                label="Owner"
                value={document.workerName ?? document.subcontractorName}
              />
              <DetailItem
                icon={CalendarDays}
                label="Submitted"
                value={formatDocumentDate(document.submittedAt)}
              />
              <DetailItem icon={CalendarClock} label="Expiry" value={expiryLabel(document)} />
              <DetailItem
                icon={UserRoundCheck}
                label="Reviewer"
                value={document.reviewerName ?? "Not reviewed"}
              />
              <DetailItem
                icon={Clock3}
                label="Decision date"
                value={formatDocumentDate(document.reviewedAt)}
              />
              {(document.issuer || document.certificateNumber || document.issueDate) && (
                <>
                  <DetailItem icon={ShieldCheck} label="Issuer" value={document.issuer || "—"} />
                  <DetailItem
                    icon={FileText}
                    label="Certificate number"
                    value={document.certificateNumber || "—"}
                  />
                  <DetailItem
                    icon={CalendarDays}
                    label="Issue date"
                    value={formatDocumentDate(document.issueDate || null)}
                  />
                </>
              )}
            </div>
            {document.status === "rejected" && document.rejectionReason && (
              <p className="mt-3 rounded-xl border-[0.667px] border-[#f0736b]/30 bg-[#f0736b]/10 p-3 text-[11px] leading-[17px] text-[#ff9a93]">
                Rejection reason: {document.rejectionReason}
              </p>
            )}
          </section>

          <div className="border-accent/20 bg-accent/5 rounded-xl border-[0.667px] p-3.5">
            <p className="text-accent text-[9px] leading-[13.5px] font-semibold tracking-[1.26px] uppercase">
              Next action
            </p>
            <p className="text-foreground/80 pt-1 text-[11px] leading-[17.875px]">{nextAction}</p>
          </div>
        </div>
      </div>

      <section className={cn(documentPanel, "mt-4 p-5")}>
        <h2 className={sectionTitle}>Review &amp; activity history</h2>
        <p className={cn(sectionText, "pb-3")}>
          Every submission, decision and replacement is preserved
        </p>
        <ol className="grid gap-3" aria-label="Review history">
          {history.map((entry, index) => {
            const { title, icon: Icon } = historyCopy[entry.action];
            return (
              <li key={`${entry.at}-${entry.action}-${index}`} className="flex items-start gap-3">
                <span
                  className={cn(
                    "flex size-6 shrink-0 items-center justify-center rounded-full",
                    entry.action === "accepted"
                      ? "bg-accent/15 text-accent"
                      : entry.action === "rejected"
                        ? "bg-[#f0736b]/15 text-[#f0736b]"
                        : "bg-foreground/[0.06] text-muted",
                  )}
                >
                  <Icon size={12} aria-hidden="true" />
                </span>
                <div className="min-w-0">
                  <p className="text-foreground text-[11px] leading-[16.5px] font-medium">
                    {title} <span className="text-muted font-normal">by {entry.actorName}</span>
                  </p>
                  <p className="text-muted text-[10px] leading-[15px]">
                    {[formatDocumentDate(entry.at), historyDetail(entry)]
                      .filter(Boolean)
                      .join(" · ")}
                  </p>
                </div>
              </li>
            );
          })}
        </ol>
      </section>

      {reviewer && (
        <ReviewDialog
          key={`${dialog}-${version}`}
          mode={dialog}
          organizationId={organizationId}
          portalId={portalId}
          document={document}
          onClose={() => setDialog(null)}
          onSaved={() => {
            setDialog(null);
            load();
          }}
        />
      )}
    </>
  );
}
