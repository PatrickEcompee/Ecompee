"use client";

import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Ban, Copy, ExternalLink, Plus, Search, ShieldCheck } from "lucide-react";
import { Button } from "@/frontend/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/frontend/components/ui/dialog";
import { EmptyState } from "@/frontend/components/shared/empty-state";
import { RequestDocumentsDialog } from "@/frontend/features/workspace/request-documents-dialog";
import {
  listDocumentRequests,
  reissueDocumentRequest,
  revokeDocumentRequest,
  type DocumentRequestRecord,
  type DocumentRequestStatus,
} from "@/frontend/services/requests";
import { cn } from "@/shared/utils/cn";
import { documentPanel } from "@/frontend/features/workspace/documents-overview";

type Filter = "all" | Exclude<DocumentRequestStatus, "revoked">;

const filters: { value: Filter; label: string }[] = [
  { value: "all", label: "All" },
  { value: "sent", label: "Sent" },
  { value: "viewed", label: "Viewed" },
  { value: "submitted", label: "Submitted" },
  { value: "expired", label: "Expired" },
];

const statusLabel: Record<DocumentRequestStatus, string> = {
  sent: "Sent",
  viewed: "Viewed",
  submitted: "Submitted",
  expired: "Link Expired",
  revoked: "Revoked",
};

const statusStyle: Record<DocumentRequestStatus, { badge: string; dot: string }> = {
  sent: {
    badge: "border-[#9fb2c4]/[0.28] bg-[#9fb2c4]/[0.12] text-[#9fb2c4]",
    dot: "bg-[#9fb2c4]",
  },
  viewed: { badge: "border-accent/[0.26] bg-accent/10 text-accent", dot: "bg-accent" },
  submitted: {
    badge: "border-[#e8b23a]/30 bg-[#e8b23a]/[0.12] text-[#e8b23a]",
    dot: "bg-[#e8b23a]",
  },
  expired: {
    badge: "border-[#f0736b]/30 bg-[#f0736b]/[0.12] text-[#f0736b]",
    dot: "bg-[#f0736b]",
  },
  revoked: {
    badge: "border-[#f0736b]/30 bg-[#f0736b]/[0.12] text-[#f0736b]",
    dot: "bg-[#f0736b]",
  },
};

const panel =
  "border-foreground/[0.07] bg-surface rounded-2xl border-[0.667px] shadow-[inset_0_1px_0_0_rgb(255_255_255/0.03),0_12px_15px_rgb(0_0_0/0.16)]";
const cardButton =
  "border-foreground/10 bg-foreground/[0.06] text-foreground hover:bg-foreground/10 h-8! flex-1 gap-1.5 rounded-xl border-[0.667px] px-3 text-[12px]! leading-4 font-semibold";

function formatDate(value: string) {
  return new Date(value).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

function scopeLabel(request: DocumentRequestRecord) {
  const workers = [...new Set(request.items.flatMap((item) => item.workerName ?? []))];
  const count = request.items.length;
  const documents = `${count} ${count === 1 ? "document" : "documents"}`;
  return workers.length
    ? `${workers.join(", ")} · ${documents}`
    : `Company-level request · ${documents}`;
}

function ExpiryLabel({ request, now }: { request: DocumentRequestRecord; now: number }) {
  if (request.status === "revoked") return <span className="text-[#f0736b]">Link revoked</span>;
  if (request.status === "expired") return <span className="text-[#f0736b]">Link expired</span>;
  const days = Math.max(Math.ceil((new Date(request.expiresAt).getTime() - now) / 86_400_000), 0);
  return (
    <span className={request.status !== "submitted" && days <= 3 ? "text-[#e8b23a]" : undefined}>
      Link expires in {days}d
    </span>
  );
}

function RequestCard({
  request,
  canManage,
  busy,
  now,
  onCopy,
  onOpen,
  onRevoke,
}: {
  request: DocumentRequestRecord;
  canManage: boolean;
  busy: boolean;
  now: number;
  onCopy: (request: DocumentRequestRecord) => void;
  onOpen: (request: DocumentRequestRecord) => void;
  onRevoke: (request: DocumentRequestRecord) => void;
}) {
  const linkActive = !busy && request.status !== "submitted";
  const canRevoke = canManage && (request.status === "sent" || request.status === "viewed");
  const style = statusStyle[request.status];
  return (
    <article className={cn(panel, "flex flex-col p-4")}>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className="text-foreground truncate text-[13px] leading-[19.5px] font-semibold">
            {request.subcontractorName}
          </h2>
          <p className="text-muted truncate pt-0.5 text-[10px] leading-[15px]">
            {scopeLabel(request)}
          </p>
        </div>
        <span
          className={cn(
            "flex shrink-0 items-center gap-1.5 rounded-full border-[0.667px] px-[9px] py-[3px] text-[11px] leading-[16.5px] font-semibold tracking-[0.11px]",
            style.badge,
          )}
        >
          <span aria-hidden="true" className={cn("size-[5px] rounded-full", style.dot)} />
          {statusLabel[request.status]}
        </span>
      </div>
      <div className="border-foreground/5 bg-foreground/[0.02] mt-3 rounded-xl border-[0.667px] p-2.5">
        {request.message && (
          <p className="text-muted line-clamp-2 text-[10px] leading-[15px]">{request.message}</p>
        )}
        <p className="text-muted flex flex-wrap gap-x-4 pt-2 text-[9px] leading-[13.5px]">
          {request.sentAt && <span>Sent {formatDate(request.sentAt)}</span>}
          <ExpiryLabel request={request} now={now} />
          {request.submittedAt && (
            <span className="text-accent">Submitted {formatDate(request.submittedAt)}</span>
          )}
        </p>
      </div>
      {canManage && (
        <div className="mt-auto flex gap-2 pt-3">
          <Button
            type="button"
            variant="secondary"
            disabled={!linkActive}
            onClick={() => onCopy(request)}
            className={cardButton}
          >
            <Copy size={14} aria-hidden="true" /> Copy link
          </Button>
          <Button
            type="button"
            variant="secondary"
            disabled={!linkActive}
            onClick={() => onOpen(request)}
            className={cardButton}
          >
            <ExternalLink size={14} aria-hidden="true" /> Open upload page
          </Button>
          {canRevoke && (
            <Button
              type="button"
              variant="secondary"
              disabled={busy}
              onClick={() => onRevoke(request)}
              aria-label={`Revoke link for ${request.subcontractorName}`}
              title="Revoke link"
              className="border-foreground/10 bg-foreground/[0.06] text-muted hover:text-danger size-8 h-8! shrink-0 rounded-xl border-[0.667px] p-0"
            >
              <Ban size={14} aria-hidden="true" />
            </Button>
          )}
        </div>
      )}
    </article>
  );
}

export function RequestsOverview({
  organizationId,
  basePath,
  canManage,
  startWithNewRequest = false,
}: {
  organizationId: string;
  basePath: string;
  canManage: boolean;
  startWithNewRequest?: boolean;
}) {
  const [requests, setRequests] = useState<DocumentRequestRecord[]>([]);
  const [status, setStatus] = useState<"loading" | "ready" | "unavailable">("loading");
  const [filter, setFilter] = useState<Filter>("all");
  const [query, setQuery] = useState("");
  const [creating, setCreating] = useState(canManage && startWithNewRequest);
  const [busyId, setBusyId] = useState("");
  const [revoking, setRevoking] = useState<DocumentRequestRecord | null>(null);
  const [now, setNow] = useState(0);

  useEffect(() => {
    let active = true;
    listDocumentRequests(organizationId)
      .then((payload) => {
        if (!active) return;
        setRequests(payload.requests);
        setNow(Date.now());
        setStatus("ready");
      })
      .catch(() => active && setStatus("unavailable"));
    return () => {
      active = false;
    };
  }, [organizationId]);

  function replace(record: DocumentRequestRecord) {
    setRequests((current) => current.map((item) => (item.id === record.id ? record : item)));
  }

  async function freshLink(request: DocumentRequestRecord) {
    setBusyId(request.id);
    try {
      const result = await reissueDocumentRequest(organizationId, request.id);
      setNow(Date.now());
      replace({ ...result.request, subcontractorName: request.subcontractorName });
      return result.uploadUrl;
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "A new link could not be issued.");
      return null;
    } finally {
      setBusyId("");
    }
  }

  async function copyLink(request: DocumentRequestRecord) {
    const url = await freshLink(request);
    if (!url) return;
    try {
      await navigator.clipboard.writeText(url);
      toast.success("New link copied. The previous link no longer works.");
    } catch {
      toast.error("The new link could not be copied. Use Open upload page instead.");
    }
  }

  async function openUploadPage(request: DocumentRequestRecord) {
    const tab = window.open("about:blank", "_blank");
    const url = await freshLink(request);
    if (!tab) return;
    if (!url) {
      tab.close();
      return;
    }
    tab.opener = null;
    tab.location.href = url;
  }

  async function revoke() {
    if (!revoking) return;
    const request = revoking;
    setBusyId(request.id);
    try {
      const result = await revokeDocumentRequest(organizationId, request.id);
      replace({ ...result.request, subcontractorName: request.subcontractorName });
      toast.success("Link revoked. It can no longer be used to upload.");
      setRevoking(null);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "The link could not be revoked.");
    } finally {
      setBusyId("");
    }
  }

  const needle = query.trim().toLowerCase();
  const visible = requests.filter(
    (request) =>
      (filter === "all" || request.status === filter) &&
      (!needle ||
        [
          request.subcontractorName,
          request.message,
          ...request.items.map((item) => item.requirementName),
          ...request.items.flatMap((item) => item.workerName ?? []),
        ]
          .join(" ")
          .toLowerCase()
          .includes(needle)),
  );
  const count = (value: Filter) =>
    value === "all" ? requests.length : requests.filter((item) => item.status === value).length;

  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="max-w-[672px]">
          <p className="text-muted text-[11px] leading-[16.5px] font-semibold tracking-[1.54px] uppercase">
            Secure evidence requests
          </p>
          <h1 className="text-foreground pt-2 font-[family-name:var(--font-display)] text-[30px] leading-[37.5px] font-semibold tracking-[-0.75px]">
            Requests
          </h1>
          <p className="text-muted pt-1.5 text-[14px] leading-[22.75px]">
            Send a time-limited upload link to a subcontractor or worker. No ECOMPEE account is
            needed to upload.
          </p>
        </div>
        {canManage && (
          <Button
            type="button"
            onClick={() => setCreating(true)}
            className="text-accent-foreground h-10 gap-2 rounded-xl px-4 text-[14px] leading-5 font-semibold shadow-[0_0_0_1px_rgb(112_240_0/0.25)]"
          >
            <Plus size={16} aria-hidden="true" /> New request
          </Button>
        )}
      </div>

      <div className={cn(panel, "mt-4 flex flex-wrap items-center gap-2.5 p-3.5")}>
        <label className="relative min-w-[220px] flex-1">
          <Search
            size={14}
            aria-hidden="true"
            className="text-muted absolute top-1/2 left-3 -translate-y-1/2"
          />
          <input
            aria-label="Search requests"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search subcontractor or document"
            className="border-foreground/10 bg-foreground/[0.04] text-foreground placeholder:text-foreground/35 focus:border-accent h-[41.333px] w-full rounded-xl border-[0.667px] pr-3.5 pl-9 text-[14px] outline-none"
          />
        </label>
        <div role="group" aria-label="Filter by status" className="flex flex-wrap gap-1">
          {filters.map((item) => {
            const active = filter === item.value;
            return (
              <button
                key={item.value}
                type="button"
                aria-pressed={active}
                onClick={() => setFilter(item.value)}
                className={cn(
                  "h-7 rounded-full border-[0.667px] px-3 text-[10px] leading-[15px] font-semibold",
                  active
                    ? "border-accent bg-accent text-accent-foreground"
                    : "border-foreground/[0.07] bg-foreground/[0.03] text-muted hover:text-foreground",
                )}
              >
                {item.label}{" "}
                <span className={active ? "text-accent-foreground/60" : "text-foreground/30"}>
                  {count(item.value)}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {visible.length > 0 ? (
        <div className="grid gap-3 pt-4 lg:grid-cols-2">
          {visible.map((request) => (
            <RequestCard
              key={request.id}
              now={now}
              request={request}
              canManage={canManage}
              busy={busyId === request.id}
              onCopy={copyLink}
              onOpen={openUploadPage}
              onRevoke={setRevoking}
            />
          ))}
        </div>
      ) : status === "loading" ? (
        <div className={cn(documentPanel, "mt-4")}>
          <p role="status" className="text-muted px-4 py-10 text-center text-[12px] leading-[18px]">
            Loading requests…
          </p>
        </div>
      ) : (
        <EmptyState
          className="mt-4"
          title={
            status === "unavailable"
              ? "Request data unavailable"
              : requests.length === 0
                ? "No requests yet"
                : "No requests match your filters"
          }
          description={
            status === "unavailable"
              ? "Requests could not be loaded."
              : status === "ready" && requests.length === 0 && canManage
                ? "Create a request to send a secure upload link."
                : undefined
          }
        />
      )}

      <p className="border-accent/15 bg-accent/[0.04] text-muted mt-4 flex items-start gap-2.5 rounded-xl border-[0.667px] px-4 py-3 text-[10px] leading-[16.25px]">
        <ShieldCheck size={16} aria-hidden="true" className="text-accent mt-0.5 shrink-0" />
        Secure links expire automatically and show only the documents in that request. A completed
        upload moves evidence to Awaiting Review. It never marks a document Accepted.
      </p>

      {canManage && (
        <RequestDocumentsDialog
          open={creating}
          onOpenChange={setCreating}
          organizationId={organizationId}
          basePath={basePath}
          onCreated={(issued) => {
            setNow(Date.now());
            setRequests((current) => [issued.request, ...current]);
          }}
        />
      )}

      <Dialog open={Boolean(revoking)} onOpenChange={(open) => !open && setRevoking(null)}>
        <DialogContent>
          <DialogTitle className="text-card-title font-semibold">Revoke upload link?</DialogTitle>
          <DialogDescription className="text-body-small text-muted mt-2 leading-5">
            {revoking?.subcontractorName} will no longer be able to upload with this link. You can
            issue a new link later with Copy link.
          </DialogDescription>
          <div className="mt-5 flex justify-end gap-2">
            <Button type="button" variant="ghost" onClick={() => setRevoking(null)}>
              Cancel
            </Button>
            <Button
              type="button"
              variant="destructive"
              disabled={Boolean(busyId)}
              onClick={revoke}
              className="text-white"
            >
              Revoke link
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
