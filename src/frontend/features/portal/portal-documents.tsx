"use client";
import { Eye, LoaderCircle, Upload } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { EmptyState } from "@/frontend/components/shared/empty-state";
import { Button } from "@/frontend/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/frontend/components/ui/dialog";
import { Table, TableCell, TableHead } from "@/frontend/components/ui/table";
import { RequestedItem } from "@/frontend/features/upload/upload-request-page";
import {
  documentPanel,
  EvidenceStatusBadge,
  PillGroup,
  SearchField,
} from "@/frontend/features/workspace/documents-overview";
import {
  getUploadLinkRequest,
  uploadRequestedDocument,
  type UploadItemStatus,
  type UploadLinkRequest,
} from "@/frontend/services/upload-links";
import { validateUploadDeclaration } from "@/shared/constants/uploads";
import { cn } from "@/shared/utils/cn";

export type PortalDocumentRow = {
  requestId: string;
  itemId: string;
  requirementName: string;
  owner: string;
  ownerType: "company" | "worker";
  status: UploadItemStatus;
  rejectionReason: string | null;
  expiryDate: string | null;
  uploadBy: string;
  requestExpired: boolean;
  reviewHref: string | null;
};

const formatDate = (value: string) =>
  new Date(value).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });

const needsUpload = (row: PortalDocumentRow) =>
  !row.requestExpired && (row.status === "outstanding" || row.status === "rejected");

const expiringWithinDays = 60;

function rowStatus(row: PortalDocumentRow, now: number) {
  if (row.status === "outstanding") return row.requestExpired ? "expired" : "requested";
  if (row.status !== "accepted" || !row.expiryDate) return row.status;
  const days = (new Date(row.expiryDate).getTime() - now) / 86_400_000;
  return days < 0 ? "expired" : days <= expiringWithinDays ? "expiring" : "accepted";
}

const statusFilters = [
  { value: "all", label: "All statuses" },
  { value: "requested", label: "Requested" },
  { value: "awaiting_review", label: "Awaiting Review" },
  { value: "accepted", label: "Accepted" },
  { value: "rejected", label: "Rejected" },
  { value: "expiring", label: "Expiring" },
  { value: "expired", label: "Expired" },
];

const ownerFilters = [
  ["all", "All"],
  ["company", "Company"],
] as const;

function UploadDialog({ row, onClose }: { row: PortalDocumentRow; onClose: () => void }) {
  const router = useRouter();
  const [request, setRequest] = useState<UploadLinkRequest | null>(null);
  const [file, setFile] = useState<File>();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const item = request?.items.find((entry) => entry.id === row.itemId);

  useEffect(() => {
    let active = true;
    getUploadLinkRequest({ portalRequestId: row.requestId }).then(
      (result) => {
        if (!active) return;
        if (result.state === "open") setRequest(result.request);
        else setError("This request is no longer open.");
      },
      () => active && setError("This request could not be loaded. Try again."),
    );
    return () => {
      active = false;
    };
  }, [row.requestId]);

  function choose(selected: File) {
    if (!request) return;
    const result = validateUploadDeclaration(
      { fileName: selected.name, contentType: selected.type, size: selected.size },
      request.uploadRules,
    );
    if (result !== "ok") {
      setError(
        result === "too_large"
          ? `The selected file is larger than ${request.uploadRules.maxFileSizeMb} MB.`
          : result === "empty"
            ? "The selected file is empty."
            : "This file type is not supported.",
      );
      return;
    }
    setError("");
    setFile(selected);
  }

  async function submit() {
    if (!file) return;
    setBusy(true);
    setError("");
    try {
      await uploadRequestedDocument({ portalRequestId: row.requestId }, row.itemId, file);
      toast.success("Uploaded. It is now awaiting review.");
      router.refresh();
      onClose();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "The file could not be uploaded.");
      setBusy(false);
    }
  }

  return (
    <Dialog open onOpenChange={(open) => !open && !busy && onClose()}>
      <DialogContent className="max-h-[calc(100dvh-2rem)] max-w-[560px] overflow-y-auto p-0">
        <div className="border-b border-[var(--border)] px-5 py-4">
          <DialogTitle className="text-card-title font-semibold">Upload document</DialogTitle>
          <DialogDescription className="text-body-small mt-1 text-[var(--muted)]">
            Files are shared only with the requesting company. A reviewer will accept or reject it.
          </DialogDescription>
        </div>
        <div className="space-y-4 px-5 py-5">
          {request && item ? (
            <ul>
              <RequestedItem
                item={item}
                ownerName={request.subcontractorName}
                rules={request.uploadRules}
                file={file}
                error={error || undefined}
                busy={busy}
                onChoose={choose}
                onClear={() => setFile(undefined)}
              />
            </ul>
          ) : (
            <p role="status" className="text-body-small text-center text-[var(--muted)]">
              {error || "Loading…"}
            </p>
          )}
          <div className="flex justify-end gap-3">
            <Button type="button" variant="secondary" disabled={busy} onClick={onClose}>
              Cancel
            </Button>
            <Button
              type="button"
              disabled={!file || busy}
              onClick={submit}
              className="text-[#061626]!"
            >
              {busy && <LoaderCircle size={14} aria-hidden="true" className="animate-spin" />}
              {busy ? "Uploading…" : "Submit"}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

export function PortalDocuments({
  rows,
  search = "",
}: {
  rows: PortalDocumentRow[];
  search?: string;
}) {
  const [selected, setSelected] = useState<PortalDocumentRow | null>(null);
  const [query, setQuery] = useState(search);
  const [status, setStatus] = useState("all");
  const [owner, setOwner] = useState<(typeof ownerFilters)[number][0]>("all");
  const [now] = useState(() => Date.now());
  const shown = rows.filter(
    (row) =>
      (status === "all" || rowStatus(row, now) === status) &&
      (owner === "all" || row.ownerType === owner) &&
      `${row.requirementName} ${row.owner}`.toLowerCase().includes(query.trim().toLowerCase()),
  );
  const awaiting = rows.filter((row) => row.status === "awaiting_review").length;

  if (rows.length === 0)
    return (
      <EmptyState
        className="mt-4"
        title="No documents found"
        description="Document requests from the company will appear here."
      />
    );

  return (
    <>
      <div className={cn(documentPanel, "mt-4 p-3.5")}>
        <div className="flex flex-wrap items-end gap-2.5">
          <SearchField
            label="Search documents"
            value={query}
            onChange={setQuery}
            placeholder="Search document or worker"
          />
          <div className="shrink-0">
            <p className="text-muted text-[9px] leading-[13.5px] font-semibold tracking-[1.08px] uppercase">
              Owner
            </p>
            <div
              role="group"
              aria-label="Owner"
              className="border-foreground/[0.07] bg-foreground/[0.03] mt-1 flex h-[38px] items-center gap-1 rounded-xl border-[0.667px] p-0.5"
            >
              {ownerFilters.map(([value, label]) => (
                <button
                  key={value}
                  type="button"
                  aria-pressed={owner === value}
                  onClick={() => setOwner(value)}
                  className={cn(
                    "h-7 rounded-2xl px-2.5 text-[10px] leading-[15px] font-semibold",
                    owner === value
                      ? "bg-accent text-accent-foreground"
                      : "text-muted hover:text-foreground",
                  )}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>
        </div>
        <PillGroup
          label="Review status"
          options={statusFilters}
          value={status}
          onChange={setStatus}
        />
      </div>
      <p className="text-muted py-4 text-[11px] leading-[16.5px]">
        <span className="text-foreground font-semibold">{rows.length}</span> documents ·{" "}
        <span className="text-accent">{awaiting}</span> awaiting review
      </p>
      {shown.length === 0 ? (
        <EmptyState title="No documents found" description="No documents match these filters." />
      ) : (
        <section className={cn(documentPanel, "overflow-hidden")}>
          <Table>
            <thead>
              <tr>
                <TableHead>Document</TableHead>
                <TableHead>Owner</TableHead>
                <TableHead>Type</TableHead>
                <TableHead>Upload by / Expiry</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-right">Action</TableHead>
              </tr>
            </thead>
            <tbody>
              {shown.map((row) => (
                <tr key={`${row.requestId}-${row.itemId}`}>
                  <TableCell className="font-medium">{row.requirementName}</TableCell>
                  <TableCell>{row.owner}</TableCell>
                  <TableCell className="whitespace-nowrap">
                    {row.ownerType === "worker" ? "Worker document" : "Company document"}
                  </TableCell>
                  <TableCell className="whitespace-nowrap">
                    {needsUpload(row)
                      ? `Upload by ${formatDate(row.uploadBy)}`
                      : row.expiryDate
                        ? `Expires ${formatDate(row.expiryDate)}`
                        : "—"}
                  </TableCell>
                  <TableCell>
                    <EvidenceStatusBadge status={rowStatus(row, now)} />
                  </TableCell>
                  <TableCell className="text-right">
                    <span className="inline-flex items-center justify-end gap-2">
                      {row.reviewHref && (
                        <Link
                          href={row.reviewHref}
                          aria-label={`Open ${row.requirementName}`}
                          title={row.status === "awaiting_review" ? "Review" : "View"}
                          className="rounded-lg border border-[var(--border)] bg-[var(--surface-raised)] p-2"
                        >
                          <Eye size={14} aria-hidden="true" />
                        </Link>
                      )}
                      {needsUpload(row) && (
                        <button
                          type="button"
                          aria-label={`Upload ${row.requirementName}`}
                          title="Upload"
                          onClick={() => setSelected(row)}
                          className="text-accent rounded-lg border border-[var(--border)] bg-[var(--surface-raised)] p-2"
                        >
                          <Upload size={14} aria-hidden="true" />
                        </button>
                      )}
                      {!row.reviewHref && !needsUpload(row) && "—"}
                    </span>
                  </TableCell>
                </tr>
              ))}
            </tbody>
          </Table>
        </section>
      )}
      {selected && <UploadDialog row={selected} onClose={() => setSelected(null)} />}
    </>
  );
}
