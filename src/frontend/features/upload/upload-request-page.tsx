"use client";

import {
  useEffect,
  useRef,
  useState,
  type ChangeEvent,
  type DragEvent,
  type ReactNode,
} from "react";
import Link from "next/link";
import {
  ArrowRight,
  CalendarClock,
  CheckCircle2,
  CircleAlert,
  Clock3,
  FileText,
  LoaderCircle,
  Lock,
  UploadCloud,
  X,
} from "lucide-react";
import { MarketingLayout } from "@/frontend/features/marketing/marketing-page";
import { ApiClientError } from "@/frontend/lib/api-client";
import {
  getUploadLinkRequest,
  uploadRequestedDocument,
  type UploadItemStatus,
  type UploadLinkItem,
  type UploadLinkRequest,
} from "@/frontend/services/upload-links";
import {
  describeUploadTypes,
  uploadAcceptAttribute,
  uploadTypeOptions,
  validateUploadDeclaration,
  type UploadRules,
} from "@/shared/constants/uploads";
import { pageRoutes } from "@/shared/routes/pages";
import { cn } from "@/shared/utils/cn";

type PageState =
  | { kind: "loading" }
  | { kind: "invalid" | "expired" | "revoked" | "unavailable" }
  | { kind: "open"; request: UploadLinkRequest };

const inactiveCopy = {
  invalid: {
    title: "This upload link is invalid",
    text: "We could not validate this link. Check that you used the complete address from your request.",
  },
  expired: {
    title: "This upload link has expired",
    text: "Ask your contractor contact to send a new request link.",
  },
  revoked: {
    title: "This upload link is no longer active",
    text: "The contractor has cancelled this link. Ask your contractor contact for a new one.",
  },
  unavailable: {
    title: "We can’t check this link right now",
    text: "The upload service is not responding. Try again in a few minutes.",
  },
} as const;

const portalInactiveCopy: Record<keyof typeof inactiveCopy, { title: string; text: string }> = {
  invalid: {
    title: "This request was not found",
    text: "Go back to your portal and choose a request from the list.",
  },
  expired: {
    title: "This request has expired",
    text: "Ask your contractor contact to send it again.",
  },
  revoked: {
    title: "This request was cancelled",
    text: "The contractor has cancelled this request.",
  },
  unavailable: {
    title: "We can’t load this request right now",
    text: "The upload service is not responding. Try again in a few minutes.",
  },
};

function fileError(result: "unsupported_type" | "too_large" | "empty", rules: UploadRules) {
  if (result === "unsupported_type")
    return `Choose a ${describeUploadTypes(rules.allowedTypes)} file.`;
  if (result === "too_large") return `The selected file is larger than ${rules.maxFileSizeMb} MB.`;
  return "The selected file is empty.";
}

const pillLabel: Record<UploadItemStatus, string> = {
  outstanding: "Required",
  rejected: "Replacement needed",
  awaiting_review: "Awaiting review",
  accepted: "Accepted",
};

const container =
  "mx-auto w-full max-w-[1120px] px-4 pt-8 pb-16 sm:px-5 sm:pt-[50px] sm:pb-[100px]";
const eyebrow =
  "text-[#9bafbf] text-[11px] leading-[16.5px] font-semibold tracking-[1.54px] uppercase";
const heading =
  "text-foreground max-w-[728px] pt-2 font-[family-name:var(--font-display)] text-[24px] leading-8 font-semibold tracking-[-0.48px] break-words sm:text-[30px] sm:leading-9 sm:tracking-[-0.6px]";
const lead = "text-[#9bafbf] max-w-[728px] pt-2 text-[13px] leading-5 break-words sm:text-[14px]";

function formatDate(value: string) {
  return new Date(value).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

function formatSize(bytes: number) {
  return bytes < 1024 * 1024
    ? `${Math.max(1, Math.round(bytes / 1024))} KB`
    : `${(bytes / 1024 / 1024).toFixed(2)} MB`;
}

function canUpload(item: UploadLinkItem) {
  return item.status === "outstanding" || item.status === "rejected";
}

export function RequestedItem({
  item,
  ownerName,
  rules,
  file,
  error,
  busy,
  onChoose,
  onClear,
}: {
  item: UploadLinkItem;
  ownerName: string;
  rules: UploadRules;
  file: File | undefined;
  error: string | undefined;
  busy: boolean;
  onChoose: (file: File) => void;
  onClear: () => void;
}) {
  const input = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);
  const open = canUpload(item);
  const types =
    rules.allowedTypes.length === uploadTypeOptions.length
      ? "PDF or image"
      : describeUploadTypes(rules.allowedTypes);

  function choose(event: ChangeEvent<HTMLInputElement>) {
    const selected = event.target.files?.[0];
    event.target.value = "";
    if (selected) onChoose(selected);
  }

  function drop(event: DragEvent<HTMLButtonElement>) {
    event.preventDefault();
    setDragging(false);
    const dropped = event.dataTransfer.files?.[0];
    if (dropped && open && !busy) onChoose(dropped);
  }

  return (
    <li className="rounded-2xl border-[0.667px] border-white/[0.07] bg-[#0a1f33] p-4 shadow-[inset_0_1px_0_0_rgb(255_255_255/0.03)] drop-shadow-[0_12px_15px_rgb(0_0_0/0.16)] sm:p-5">
      <div className="flex items-start justify-between gap-3 sm:gap-4">
        <div className="min-w-0">
          <h2 className="text-[13px] leading-[19.5px] font-semibold break-words text-white">
            {item.requirementName}
          </h2>
          <p className="pt-0.5 text-[10px] leading-[15px] break-words text-[#9bafbf]">
            {item.workerName ?? ownerName} · {types}
          </p>
        </div>
        <span
          className={cn(
            "shrink-0 rounded-full border-[0.667px] px-2.5 py-1 text-[10px] leading-[15px] font-semibold",
            item.status === "outstanding" && "border-white/[0.08] bg-white/5 text-[#9bafbf]",
            item.status === "awaiting_review" && "border-warning/30 bg-warning/10 text-warning",
            item.status === "accepted" && "border-accent/30 bg-accent/10 text-accent",
            item.status === "rejected" && "border-danger/30 bg-danger/10 text-danger",
          )}
        >
          {pillLabel[item.status]}
        </span>
      </div>

      {open ? (
        <>
          <input
            ref={input}
            hidden
            type="file"
            aria-label={`Choose a file for ${item.requirementName}`}
            accept={uploadAcceptAttribute(rules.allowedTypes)}
            onChange={choose}
          />
          {file ? (
            <div className="border-accent/30 mt-3 flex min-h-20 items-center gap-3 rounded-xl border-[0.667px] bg-white/[0.02] px-3 py-3 sm:px-4">
              <FileText size={18} aria-hidden="true" className="text-accent shrink-0" />
              <span className="min-w-0 flex-1">
                <span className="text-foreground block truncate text-[12px] font-medium">
                  {file.name}
                </span>
                <span className="text-muted block text-[11px]">{formatSize(file.size)}</span>
              </span>
              <button
                type="button"
                disabled={busy}
                onClick={onClear}
                aria-label={`Remove ${file.name}`}
                className="text-muted hover:text-foreground bg-foreground/5 flex size-9 shrink-0 items-center justify-center rounded-full disabled:opacity-50"
              >
                <X size={14} aria-hidden="true" />
              </button>
            </div>
          ) : (
            <button
              type="button"
              disabled={busy}
              onClick={() => input.current?.click()}
              onDragOver={(event) => {
                event.preventDefault();
                setDragging(true);
              }}
              onDragLeave={() => setDragging(false)}
              onDrop={drop}
              className={cn(
                "hover:border-accent/40 mt-3 flex min-h-20 w-full items-center justify-center gap-2 rounded-xl border-[0.667px] border-dashed bg-white/[0.02] px-4 py-3 text-center text-[11px] leading-[16.5px] text-white/70 transition-colors",
                dragging ? "border-accent/60" : "border-white/15",
              )}
            >
              <UploadCloud size={16} aria-hidden="true" className="text-accent shrink-0" />
              {item.status === "rejected" ? `Choose a replacement ${types}` : `Choose a ${types}`}
            </button>
          )}
          {item.status === "rejected" && !error && (
            <p className="text-danger pt-2 text-[11px] leading-4">
              {item.rejectionReason
                ? `Rejected: ${item.rejectionReason} Upload a replacement.`
                : "This document was rejected. Upload a replacement."}
            </p>
          )}
          {error && (
            <p className="text-danger pt-2 text-[11px] leading-4" role="alert">
              {error}
            </p>
          )}
        </>
      ) : (
        <div className="mt-3 flex min-h-20 items-center justify-center gap-2 rounded-xl border-[0.667px] border-white/15 bg-white/[0.02] px-4 py-3 text-[11px] leading-[16.5px]">
          {item.status === "accepted" ? (
            <CheckCircle2 size={16} aria-hidden="true" className="text-accent shrink-0" />
          ) : (
            <Clock3 size={16} aria-hidden="true" className="text-warning shrink-0" />
          )}
          <span className="min-w-0 truncate text-white/70">
            {item.fileName ?? "Document"} ·{" "}
            {item.status === "accepted" ? "Accepted" : "Received, awaiting review"}
          </span>
        </div>
      )}
    </li>
  );
}

export function UploadRequestPage({
  token = "",
  portalRequestId,
}: {
  token?: string;
  portalRequestId?: string;
}) {
  const [state, setState] = useState<PageState>({ kind: "loading" });
  const [version, setVersion] = useState(0);
  const [files, setFiles] = useState<Record<string, File>>({});
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null);
  const [submitted, setSubmitted] = useState(false);

  useEffect(() => {
    let active = true;
    getUploadLinkRequest(portalRequestId ? { portalRequestId } : { token })
      .then((result) => {
        if (!active) return;
        setState(
          result.state === "open"
            ? { kind: "open", request: result.request }
            : { kind: result.state },
        );
      })
      .catch((error: unknown) => {
        if (!active) return;
        setState({
          kind: error instanceof ApiClientError && error.status === 404 ? "invalid" : "unavailable",
        });
      });
    return () => {
      active = false;
    };
  }, [token, portalRequestId, version]);

  function without<T>(record: Record<string, T>, key: string) {
    const next = { ...record };
    delete next[key];
    return next;
  }

  function choose(itemId: string, file: File, rules: UploadRules) {
    const result = validateUploadDeclaration(
      { fileName: file.name, contentType: file.type, size: file.size },
      rules,
    );
    if (result !== "ok") {
      setErrors((current) => ({ ...current, [itemId]: fileError(result, rules) }));
      return;
    }
    setSubmitted(false);
    setErrors((current) => without(current, itemId));
    setFiles((current) => ({ ...current, [itemId]: file }));
  }

  async function submit() {
    const queue = Object.entries(files);
    if (!queue.length) return;
    setProgress({ done: 0, total: queue.length });
    const failed: Record<string, string> = {};
    for (const [index, [itemId, file]] of queue.entries()) {
      try {
        await uploadRequestedDocument(
          portalRequestId ? { portalRequestId } : { token },
          itemId,
          file,
        );
        setFiles((current) => without(current, itemId));
      } catch (cause) {
        failed[itemId] =
          cause instanceof ApiClientError
            ? cause.message
            : "The file could not be uploaded. Try again.";
      }
      setProgress({ done: index + 1, total: queue.length });
    }
    setErrors(failed);
    setProgress(null);
    setSubmitted(Object.keys(failed).length < queue.length);
    setVersion((value) => value + 1);
  }

  const frame = (content: ReactNode) =>
    portalRequestId ? (
      <main>
        <div className="mx-auto w-full max-w-[1120px] px-4 pt-6 sm:px-5">
          <Link href={pageRoutes.portal} className="text-muted! text-[13px]">
            ← Back to portal
          </Link>
        </div>
        {content}
      </main>
    ) : (
      <MarketingLayout active="">{content}</MarketingLayout>
    );

  if (state.kind !== "open") {
    const texts = portalRequestId ? portalInactiveCopy : inactiveCopy;
    const copy = state.kind === "loading" ? null : texts[state.kind];
    return frame(
      <section className={container} aria-busy={state.kind === "loading"}>
        <p className={eyebrow}>Secure document upload</p>
        <h1 className={heading}>{copy ? copy.title : "Checking your link"}</h1>
        <p className={lead}>{copy ? copy.text : "This only takes a moment."}</p>
        {copy ? (
          <p className="text-muted flex items-center gap-1.5 pt-4 text-[12px] leading-4">
            <CircleAlert size={14} aria-hidden="true" /> No files can be submitted from an inactive
            link.
          </p>
        ) : (
          <div className="mt-6 rounded-2xl border-[0.667px] border-white/[0.07] bg-[#0a1f33] shadow-[inset_0_1px_0_0_rgb(255_255_255/0.03)] drop-shadow-[0_12px_15px_rgb(0_0_0/0.16)]">
            <p
              role="status"
              className="px-4 py-10 text-center text-[12px] leading-[18px] text-[#9bafbf]"
            >
              Loading requested documents…
            </p>
          </div>
        )}
        {copy && !portalRequestId && (
          <Link href="/" className="text-accent! mt-6 inline-block text-[13px] font-semibold">
            Return to ECOMPEE
          </Link>
        )}
      </section>,
    );
  }

  const { request } = state;
  const chosen = Object.keys(files).length;
  const remaining = request.items.filter(canUpload).length;

  return frame(
    <section className={container}>
      <p className={eyebrow}>Secure document upload</p>
      <h1 className={heading}>Documents requested from {request.subcontractorName}</h1>
      {request.message && <p className={lead}>{request.message}</p>}
      <p className="flex flex-wrap items-center gap-x-3 gap-y-1 pt-4 text-[11px] leading-[16.5px] text-[#9bafbf]">
        <span className="flex items-center gap-1.5">
          <CalendarClock size={14} aria-hidden="true" />{" "}
          {portalRequestId ? "Request expires" : "Link expires"} {formatDate(request.expiresAt)}
        </span>
        {!portalRequestId && (
          <span className="flex items-center gap-1.5">
            <Lock size={14} aria-hidden="true" /> No ECOMPEE account needed
          </span>
        )}
      </p>

      <ul className="mt-6 space-y-3" aria-label="Requested documents">
        {request.items.map((item) => (
          <RequestedItem
            key={item.id}
            item={item}
            ownerName={request.subcontractorName}
            rules={request.uploadRules}
            file={files[item.id]}
            error={errors[item.id]}
            busy={progress !== null}
            onChoose={(file) => choose(item.id, file, request.uploadRules)}
            onClear={() => setFiles((current) => without(current, item.id))}
          />
        ))}
      </ul>

      {remaining > 0 ? (
        <button
          type="button"
          disabled={!chosen || progress !== null}
          onClick={submit}
          className="mt-5 flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-[#70f000] px-4 py-3 text-[14px] leading-5 font-semibold text-[#061626] shadow-[0_0_0_1px_rgb(112_240_0/0.25)] transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-40"
        >
          {progress ? (
            <>
              <LoaderCircle size={16} aria-hidden="true" className="animate-spin" /> Uploading{" "}
              {Math.min(progress.done + 1, progress.total)} of {progress.total}…
            </>
          ) : (
            <>
              <ArrowRight size={16} aria-hidden="true" />
              {chosen
                ? `Submit ${chosen} ${chosen === 1 ? "document" : "documents"}`
                : "Add at least one document"}
            </>
          )}
        </button>
      ) : (
        <p
          role="status"
          className="border-accent/20 bg-accent/[0.06] text-accent mt-5 flex min-h-12 items-center justify-center gap-2 rounded-xl border px-4 py-3 text-center text-[13px] font-semibold sm:text-[14px]"
        >
          <CheckCircle2 size={16} aria-hidden="true" className="shrink-0" /> All documents received.
          They are now awaiting review.
        </p>
      )}
      {submitted && remaining > 0 && (
        <p role="status" className="text-accent pt-3 text-center text-[12px] leading-4">
          Uploaded. Those documents are now awaiting review.
        </p>
      )}
      <p className="pt-3 text-center text-[10px] leading-[16.25px] text-[#9bafbf]">
        Files are shared only with the requesting company. Submitting does not mean the document is
        accepted; a reviewer will decide.
      </p>
    </section>,
  );
}
