"use client";

import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { Check, Plus, Send } from "lucide-react";
import { Button } from "@/frontend/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/frontend/components/ui/dialog";
import { EmptyState } from "@/frontend/components/shared/empty-state";
import { useWorkspaceState } from "@/frontend/features/workspace/workspace-state-provider";
import {
  listRequirementTemplates,
  type RequirementItem,
} from "@/frontend/services/requirements";
import type {
  WorkspaceSubcontractor,
  WorkspaceWorker,
} from "@/frontend/features/workspace/workspace-state";

type RequestTarget =
  | { ownerType: "company"; company: WorkspaceSubcontractor }
  | { ownerType: "worker"; worker: WorkspaceWorker; company?: WorkspaceSubcontractor };

type RequestDocument = Pick<RequirementItem, "id" | "name"> & { custom?: boolean };

const steps = ["Recipient", "Documents", "Review", "Preview"] as const;
const defaultMessage =
  "Please upload the documents listed below so we can complete our review. The secure link expires automatically.";
const field =
  "h-10 w-full rounded-xl border border-[var(--border)] bg-[var(--surface-raised)] px-3 text-body-small text-[var(--foreground)]";

export function RequestDocumentsDialog({
  open,
  onOpenChange,
  organizationId,
  target,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  organizationId: string;
  target: RequestTarget;
}) {
  const { state } = useWorkspaceState();
  const [step, setStep] = useState(0);
  const [requirements, setRequirements] = useState<RequirementItem[]>([]);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [customName, setCustomName] = useState("");
  const [customDocuments, setCustomDocuments] = useState<RequestDocument[]>([]);
  const [message, setMessage] = useState(defaultMessage);
  const [loading, setLoading] = useState(true);
  const [loadFailed, setLoadFailed] = useState(false);

  const industry = target.ownerType === "company" ? target.company.industry : target.worker.industry;
  const industryLabel = state.industries.find((item) => item.value === industry)?.label ?? industry;
  const deliveryContact = target.company;
  const recipientName = target.ownerType === "company" ? target.company.name : target.worker.name;
  const recipientDetails =
    target.ownerType === "company"
      ? `${target.company.contact} · ${target.company.email}${target.company.phone ? ` · ${target.company.phone}` : ""}`
      : `${target.worker.role} · ${industryLabel}`;

  const selectedDocuments = useMemo(
    () => [
      ...requirements
        .filter((item) => selectedIds.includes(item.id))
        .map(({ id, name }) => ({ id, name })),
      ...customDocuments,
    ],
    [customDocuments, requirements, selectedIds],
  );

  useEffect(() => {
    if (!open) return;
    let active = true;
    listRequirementTemplates(organizationId)
      .then(({ templates }) => {
        if (!active) return;
        const matchingTemplate = templates.find(
          (template) => template.industry === industry,
        );
        setRequirements(
          (matchingTemplate?.requirements ?? []).filter((item) => item.scope === target.ownerType),
        );
      })
      .catch((error: unknown) => {
        if (!active) return;
        setLoadFailed(true);
        toast.error(error instanceof Error ? error.message : "Checklist could not be loaded.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [open, organizationId, target.ownerType, industry]);

  function toggleRequirement(id: string) {
    setSelectedIds((current) =>
      current.includes(id) ? current.filter((selectedId) => selectedId !== id) : [...current, id],
    );
  }

  function addCustomDocument() {
    const name = customName.trim();
    if (!name) return;
    setCustomDocuments((current) => [
      ...current,
      { id: `custom-${Date.now()}`, name, custom: true },
    ]);
    setCustomName("");
  }

  const canContinue =
    step === 0
      ? Boolean(deliveryContact?.email)
      : step === 1
        ? selectedDocuments.length > 0 && !loading
        : step === 2
          ? Boolean(message.trim())
          : false;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[calc(100dvh-2rem)] overflow-y-auto p-0 sm:max-w-[640px]">
        <div className="border-b border-[var(--border)] px-5 py-4 pr-12">
          <DialogTitle className="text-card-title">Request documents</DialogTitle>
          <DialogDescription className="mt-1">
            Prepare a request for a secure, time-limited upload link. No ECOMPEE account is needed to upload.
          </DialogDescription>
          <ol aria-label="Request steps" className="mt-5 grid grid-cols-4 gap-2">
            {steps.map((label, index) => (
              <li
                key={label}
                aria-current={step === index ? "step" : undefined}
                className={`text-metadata flex items-center gap-2 ${index <= step ? "text-[var(--accent)]" : "text-[var(--muted)]"}`}
              >
                <span
                  className={`flex size-5 shrink-0 items-center justify-center rounded-full ${index < step ? "bg-[var(--accent)] text-[#061626]" : index === step ? "border border-[var(--accent)]" : "border border-[var(--border)]"}`}
                >
                  {index < step ? <Check size={12} /> : index + 1}
                </span>
                {label}
              </li>
            ))}
          </ol>
        </div>

        <div className="space-y-4 p-5">
          {step === 0 && (
            <>
              {target.ownerType === "worker" && (
                <section className="rounded-xl border border-[var(--border)] bg-[var(--surface-raised)] p-4">
                  <p className="text-caption tracking-[.1em] text-[var(--muted)] uppercase">
                    Worker
                  </p>
                  <strong className="text-body-small mt-2 block">{recipientName}</strong>
                  <p className="text-metadata mt-1 text-[var(--muted)]">{recipientDetails}</p>
                </section>
              )}
              <section className="rounded-xl border border-[var(--border)] bg-[var(--surface-raised)] p-4">
                <p className="text-caption tracking-[.1em] text-[var(--muted)] uppercase">
                  {target.ownerType === "company" ? "Subcontractor recipient" : "Saved delivery contact"}
                </p>
                <strong className="text-body-small mt-2 block">
                  {deliveryContact?.name}
                </strong>
                <p className="text-metadata mt-1 text-[var(--muted)]">
                  {[deliveryContact?.contact, deliveryContact?.email, deliveryContact?.phone]
                    .filter(Boolean)
                    .join(" · ") || "No contact details saved"}
                </p>
              </section>
              <p className="text-metadata text-[var(--muted)]">
                {target.ownerType === "company"
                  ? "The request will include company-scope documents for this subcontractor."
                  : "The request will include worker-scope documents for this worker. Because no worker email is on file, the saved subcontractor contact is shown as the delivery contact."}
              </p>
              {!deliveryContact?.email && (
                <p className="text-body-small text-amber-400">
                  Add an email address to the subcontractor record before requesting documents.
                </p>
              )}
            </>
          )}

          {step === 1 && (
            <>
              <div>
                <h3 className="text-body-small font-semibold">Documents to request</h3>
                <p className="text-metadata mt-1 text-[var(--muted)]">
                  Showing {target.ownerType}-scope requirements for {industryLabel}.
                </p>
              </div>
              {loading ? (
                <EmptyState title="Loading checklist" />
              ) : requirements.length > 0 ? (
                <div className="divide-y divide-[var(--border)] rounded-xl border border-[var(--border)]">
                  {requirements.map((item) => (
                    <label key={item.id} className="flex cursor-pointer items-center gap-3 p-3">
                      <input
                        type="checkbox"
                        checked={selectedIds.includes(item.id)}
                        onChange={() => toggleRequirement(item.id)}
                        className="accent-[#70f000]"
                      />
                      <span className="min-w-0 flex-1">
                        <span className="text-body-small block">{item.name}</span>
                        <span className="text-metadata text-[var(--muted)]">
                          {industryLabel}
                        </span>
                      </span>
                      <span className="text-caption text-[var(--muted)]">Checklist</span>
                    </label>
                  ))}
                </div>
              ) : (
                <EmptyState
                  title={loadFailed ? "Checklist unavailable" : "No matching checklist items"}
                  description={loadFailed ? undefined : "Add requirements to this industry checklist first."}
                />
              )}

              <div className="grid gap-2 sm:grid-cols-[1fr_auto]">
                <input
                  aria-label="Custom document requirement"
                  className={field}
                  value={customName}
                  onChange={(event) => setCustomName(event.target.value)}
                  maxLength={160}
                  placeholder="Add a one-time document request"
                />
                <Button type="button" variant="secondary" onClick={addCustomDocument} disabled={!customName.trim()}>
                  <Plus size={14} /> Add
                </Button>
              </div>
              {customDocuments.length > 0 && (
                <ul className="space-y-2">
                  {customDocuments.map((item) => (
                    <li
                      key={item.id}
                      className="flex items-center justify-between rounded-lg border border-[var(--border)] p-3"
                    >
                      <span className="text-body-small">
                        {item.name} <span className="text-metadata text-[var(--muted)]">· one-time</span>
                      </span>
                      <button
                        type="button"
                        onClick={() => setCustomDocuments((current) => current.filter((doc) => doc.id !== item.id))}
                        className="text-metadata text-[var(--muted)] underline"
                      >
                        Remove
                      </button>
                    </li>
                  ))}
                </ul>
              )}
              <p className="text-metadata text-[var(--accent)]">
                {selectedDocuments.length} document{selectedDocuments.length === 1 ? "" : "s"} selected
              </p>
            </>
          )}

          {step === 2 && (
            <>
              <section className="rounded-xl border border-[var(--border)] bg-[var(--surface-raised)] p-4">
                <p className="text-caption tracking-[.1em] text-[var(--muted)] uppercase">Recipient</p>
                <strong className="text-body-small mt-2 block">{recipientName}</strong>
                <p className="text-metadata mt-1 text-[var(--muted)]">
                  {target.ownerType === "worker" ? `${target.worker.company} · ` : ""}
                  {deliveryContact?.email}
                </p>
                <p className="text-metadata mt-1 text-[var(--muted)]">
                  {target.ownerType === "company" ? "Company documents" : "Worker documents"}
                </p>
              </section>
              <section className="rounded-xl border border-[var(--border)] bg-[var(--surface-raised)] p-4">
                <p className="text-caption tracking-[.1em] text-[var(--muted)] uppercase">
                  Documents requested
                </p>
                <ul className="mt-2 space-y-1">
                  {selectedDocuments.map((item) => (
                    <li key={item.id} className="text-body-small flex items-start gap-2">
                      <Check size={14} className="mt-0.5 text-[var(--accent)]" />
                      <span>{item.name}</span>
                    </li>
                  ))}
                </ul>
              </section>
              <label className="block">
                <span className="text-caption mb-2 block tracking-[.1em] text-[var(--muted)] uppercase">
                  Message
                </span>
                <textarea
                  className="min-h-24 w-full rounded-xl border border-[var(--border)] bg-[var(--surface-raised)] p-3 text-body-small"
                  value={message}
                  maxLength={1000}
                  onChange={(event) => setMessage(event.target.value)}
                />
              </label>
              <p className="text-metadata text-[var(--muted)]">
                The link expiry and delivery method will follow the approved request settings.
              </p>
            </>
          )}

          {step === 3 && (
            <div className="space-y-4 py-4 text-center">
              <span className="mx-auto flex size-12 items-center justify-center rounded-full bg-[var(--surface-raised)] text-[var(--accent)]">
                <Send size={20} />
              </span>
              <div>
                <h3 className="text-subheading font-semibold">Request preview complete</h3>
                <p className="text-body-small mt-2 text-[var(--muted)]">
                  This UI preview does not create or send a secure upload link.
                </p>
              </div>
              <div className="rounded-xl border border-[var(--border)] bg-[var(--surface-raised)] p-4 text-left">
                <p className="text-body-small font-medium">{recipientName}</p>
                <p className="text-metadata mt-1 text-[var(--muted)]">
                  {selectedDocuments.length} document{selectedDocuments.length === 1 ? "" : "s"} · {deliveryContact?.email}
                </p>
              </div>
            </div>
          )}
        </div>

        <div className="flex items-center justify-between border-t border-[var(--border)] px-5 py-4">
          <Button
            type="button"
            variant="secondary"
            onClick={() => (step === 0 || step === 3 ? onOpenChange(false) : setStep((value) => value - 1))}
          >
            {step === 0 || step === 3 ? "Close" : "Back"}
          </Button>
          {step < 3 && (
            <Button type="button" onClick={() => setStep((value) => value + 1)} disabled={!canContinue}>
              {step === 2 ? "Preview request" : "Continue"}
            </Button>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
