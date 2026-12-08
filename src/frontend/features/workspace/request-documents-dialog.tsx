"use client";

import Link from "next/link";
import { useEffect, useState, type ReactNode } from "react";
import { toast } from "sonner";
import { Check, ChevronDown, ChevronRight, Copy, Link2, Plus, Send, Shield } from "lucide-react";
import { Button } from "@/frontend/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/frontend/components/ui/dialog";
import { Input } from "@/frontend/components/ui/input";
import { EmptyState } from "@/frontend/components/shared/empty-state";
import { useWorkspaceState } from "@/frontend/features/workspace/workspace-state-provider";
import {
  listRequirementTemplates,
  type RequirementTemplate,
} from "@/frontend/services/requirements";
import {
  createDocumentRequest,
  type IssuedRequestLink,
  type NewDocumentRequest,
} from "@/frontend/services/requests";
import type {
  WorkspaceSubcontractor,
  WorkspaceWorker,
} from "@/frontend/features/workspace/workspace-state";
import { cn } from "@/shared/utils/cn";

const steps = ["Recipient", "Documents", "Review", "Sent"] as const;
const expiryOptions = [7, 14, 30] as const;
const defaultMessage =
  "Please upload the documents listed below so we can complete our review. The secure link expires automatically.";

const fieldLabel =
  "text-muted block text-[11px] leading-[16.5px] font-semibold tracking-[1.54px] uppercase";
const cardLabel = "text-muted text-[10px] leading-[15px] tracking-[0.5px] uppercase";
const fieldControl =
  "border-foreground/10 bg-foreground/[0.04] text-foreground w-full rounded-xl border-[0.667px] text-[14px] outline-none focus:border-accent";
const infoCard = "border-foreground/[0.06] bg-foreground/[0.03] rounded-xl border-[0.667px] p-3";
const checkbox = "accent-accent size-[13px] shrink-0";
const footerGhost =
  "text-muted hover:text-foreground h-10 rounded-xl px-4 text-[14px] leading-5 font-semibold hover:bg-transparent";
const footerPrimary =
  "text-accent-foreground h-10 gap-2 rounded-xl px-4 text-[14px] leading-5 font-semibold shadow-[0_0_0_1px_rgb(112_240_0/0.25)]";

type RequestTarget =
  | { ownerType: "company"; company: WorkspaceSubcontractor }
  | { ownerType: "worker"; worker: WorkspaceWorker; company?: WorkspaceSubcontractor };
type CustomItem = { key: string; name: string; workerId?: string };
type RequestGroup = {
  key: string;
  label: string;
  workerId?: string;
  requirements: { id: string; name: string }[];
};

function itemKey(workerId: string | undefined, requirementId: string) {
  return `${workerId ?? "company"}:${requirementId}`;
}

function Stepper({ step }: { step: number }) {
  return (
    <ol className="flex items-center gap-1.5" aria-label="Request progress">
      {steps.map((label, index) => {
        const done = index < step;
        const current = index === step;
        return (
          <li
            key={label}
            className="flex flex-1 items-center gap-1.5 last:flex-none"
            aria-current={current ? "step" : undefined}
          >
            <span
              className={cn(
                "flex size-5 shrink-0 items-center justify-center rounded-full text-[9px] leading-[13.5px] font-semibold",
                done && "bg-accent text-accent-foreground",
                current && "border-accent/30 bg-accent/15 text-accent border-[0.667px]",
                !done && !current && "bg-foreground/5 text-foreground/30",
              )}
            >
              {done ? <Check size={12} strokeWidth={2.5} aria-hidden="true" /> : index + 1}
            </span>
            <span
              className={cn(
                "text-[10px] leading-[15px] font-semibold whitespace-nowrap",
                done || current ? "text-accent" : "text-foreground/25",
              )}
            >
              {label}
            </span>
            {index < steps.length - 1 && (
              <span
                aria-hidden="true"
                className={cn("h-px min-w-2 flex-1", done ? "bg-accent/40" : "bg-foreground/10")}
              />
            )}
          </li>
        );
      })}
    </ol>
  );
}

export function IssuedLinkPanel({
  issued,
  subcontractorName,
}: {
  issued: IssuedRequestLink;
  subcontractorName: string;
}) {
  const expiry = new Date(issued.request.expiresAt).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(issued.uploadUrl);
      toast.success("Upload link copied.");
    } catch {
      toast.error("The link could not be copied. Select it and copy it manually.");
    }
  }

  return (
    <div className="flex flex-col items-center pt-7 pb-2">
      <span className="flex size-12 items-center justify-center rounded-2xl">
        <Send size={20} aria-hidden="true" className="text-accent" />
      </span>
      <h3 className="text-foreground pt-3 font-[family-name:var(--font-display)] text-[18px] leading-7 font-semibold tracking-[-0.36px]">
        Request sent
      </h3>
      <p className="text-muted w-full max-w-[384px] pt-1 text-center text-[11px] leading-[16.5px]">
        {issued.emailSent
          ? `A secure link has been emailed to ${subcontractorName}.`
          : `The request was saved, but the email could not be sent. Copy the link below and share it with ${subcontractorName}.`}{" "}
        It expires on {expiry} and shows only the requested documents.
      </p>
      <div className="border-foreground/[0.07] bg-foreground/[0.04] mt-4 flex w-full items-center gap-2 rounded-xl border-[0.667px] px-3 py-2">
        <Link2 size={16} aria-hidden="true" className="text-accent shrink-0" />
        <input
          readOnly
          aria-label="Secure upload link"
          value={issued.uploadUrl}
          onFocus={(event) => event.currentTarget.select()}
          className="text-foreground/70 min-w-0 flex-1 bg-transparent text-[10px] leading-[15px] outline-none"
        />
        <button
          type="button"
          onClick={copyLink}
          aria-label="Copy upload link"
          className="bg-foreground/[0.06] text-foreground/60 hover:text-foreground flex size-7 shrink-0 items-center justify-center rounded-2xl"
        >
          <Copy size={14} aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}

function DialogFooter({ children }: { children: ReactNode }) {
  return (
    <div className="border-foreground/[0.07] flex items-center justify-between border-t-[0.667px] px-5 py-4">
      {children}
    </div>
  );
}

export function RequestDocumentsDialog({
  open,
  onOpenChange,
  organizationId,
  basePath,
  onCreated,
  target,
  initialTemplates,
  createRequest,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  organizationId: string;
  basePath?: string;
  onCreated?: (issued: IssuedRequestLink) => void;
  target?: RequestTarget;
  initialTemplates?: RequirementTemplate[];
  createRequest?: (input: NewDocumentRequest) => Promise<IssuedRequestLink>;
}) {
  const { state } = useWorkspaceState();
  const [step, setStep] = useState(0);
  const initialSubcontractorId = !target
    ? ""
    : target.ownerType === "company"
      ? target.company.id
      : target.worker.companyId;
  const initialWorkerIds = target?.ownerType === "worker" ? [target.worker.id] : [];
  const [subcontractorId, setSubcontractorId] = useState(initialSubcontractorId);
  const [workerIds, setWorkerIds] = useState<string[]>(initialWorkerIds);
  const [templates, setTemplates] = useState<RequirementTemplate[] | null>(
    initialTemplates ?? null,
  );
  const [templatesError, setTemplatesError] = useState(false);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [customItems, setCustomItems] = useState<CustomItem[]>([]);
  const [customName, setCustomName] = useState("");
  const [customTarget, setCustomTarget] = useState("company");
  const [message, setMessage] = useState(defaultMessage);
  const [expiresInDays, setExpiresInDays] = useState<(typeof expiryOptions)[number]>(7);
  const [sending, setSending] = useState(false);
  const [issued, setIssued] = useState<IssuedRequestLink | null>(null);

  const subcontractors = state.subcontractors.filter((item) => item.status === "Active");
  const subcontractor = subcontractors.find((item) => item.id === subcontractorId);
  const workers = state.workers.filter(
    (worker) => worker.status === "Active" && worker.companyId === subcontractorId,
  );
  const selectedWorkers = workers.filter((worker) => workerIds.includes(worker.id));

  useEffect(() => {
    if (!open || templates) return;
    let active = true;
    listRequirementTemplates(organizationId)
      .then((payload) => active && setTemplates(payload.templates))
      .catch(() => active && setTemplatesError(true));
    return () => {
      active = false;
    };
  }, [open, organizationId, templates]);

  const groups: RequestGroup[] = (() => {
    if (!subcontractor) return [];
    const requirementsFor = (industry: string, scope: "company" | "worker") =>
      (templates ?? [])
        .find((template) => template.industry === industry)
        ?.requirements.filter((item) => item.scope === scope)
        .map((item) => ({ id: item.id, name: item.name })) ?? [];
    return [
      {
        key: "company",
        label: subcontractor.name,
        requirements: requirementsFor(subcontractor.industry, "company"),
      },
      ...selectedWorkers.map((worker) => ({
        key: worker.id,
        label: worker.name,
        workerId: worker.id,
        requirements: requirementsFor(worker.industry, "worker"),
      })),
    ];
  })();

  const visibleCustom = customItems.filter(
    (item) => !item.workerId || workerIds.includes(item.workerId),
  );
  const chosenCustom = visibleCustom.filter((item) => selected.has(item.key));
  const selectedCount =
    groups.reduce(
      (total, group) =>
        total +
        group.requirements.filter((item) => selected.has(itemKey(group.workerId, item.id))).length,
      0,
    ) + chosenCustom.length;

  function reset() {
    setStep(0);
    setSubcontractorId(initialSubcontractorId);
    setWorkerIds(initialWorkerIds);
    setSelected(new Set());
    setCustomItems([]);
    setCustomName("");
    setCustomTarget("company");
    setMessage(defaultMessage);
    setExpiresInDays(7);
    setIssued(null);
  }

  function close(next: boolean) {
    onOpenChange(next);
    if (!next) reset();
  }

  function chooseSubcontractor(id: string) {
    setSubcontractorId(id);
    setWorkerIds([]);
    setSelected(new Set());
    setCustomItems([]);
    setCustomTarget("company");
  }

  function toggle(key: string) {
    setSelected((current) => {
      const next = new Set(current);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  }

  function goToDocuments() {
    setSelected(
      (current) =>
        new Set([
          ...current,
          ...groups.flatMap((group) =>
            group.requirements.map((item) => itemKey(group.workerId, item.id)),
          ),
        ]),
    );
    setStep(1);
  }

  function addCustom() {
    const name = customName.trim();
    if (!name) return;
    const workerId = customTarget === "company" ? undefined : customTarget;
    const key = `custom:${workerId ?? "company"}:${name.toLowerCase()}`;
    if (customItems.some((item) => item.key === key)) {
      toast.error("That document is already in this request.");
      return;
    }
    setCustomItems((current) => [...current, { key, name, workerId }]);
    setSelected((current) => new Set([...current, key]));
    setCustomName("");
  }

  async function send() {
    if (!subcontractor) return;
    setSending(true);
    try {
      const items = [
        ...groups.flatMap((group) =>
          group.requirements
            .filter((item) => selected.has(itemKey(group.workerId, item.id)))
            .map((item) => ({
              requirementId: item.id,
              ...(group.workerId ? { workerId: group.workerId } : {}),
            })),
        ),
        ...chosenCustom.map((item) => ({
          name: item.name,
          ...(item.workerId ? { workerId: item.workerId } : {}),
        })),
      ];
      const input = {
        subcontractorId: subcontractor.id,
        items,
        message: message.trim(),
        expiresInDays,
      };
      const result = createRequest
        ? await createRequest(input)
        : await createDocumentRequest(organizationId, input);
      setIssued(result);
      setStep(3);
      onCreated?.(result);
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "The request could not be sent. Try again.",
      );
    } finally {
      setSending(false);
    }
  }

  const reviewItems = [
    ...groups.flatMap((group) =>
      group.requirements
        .filter((item) => selected.has(itemKey(group.workerId, item.id)))
        .map((item) => ({
          key: itemKey(group.workerId, item.id),
          name: item.name,
          worker: group.workerId ? group.label : null,
        })),
    ),
    ...chosenCustom.map((item) => ({
      key: item.key,
      name: item.name,
      worker: item.workerId
        ? (selectedWorkers.find((worker) => worker.id === item.workerId)?.name ?? null)
        : null,
    })),
  ];

  const industryLabel = (value: string) =>
    state.industries.find((item) => item.value === value)?.label ?? value;

  return (
    <Dialog open={open} onOpenChange={close}>
      <DialogContent className="bg-surface-raised border-foreground/10 [&>[aria-label='Close_dialog']]:bg-foreground/5 max-h-[calc(100dvh-2rem)] max-w-[640px] overflow-y-auto rounded-2xl border-[0.667px] p-0 shadow-[0_25px_50px_-12px_rgb(0_0_0/0.25)] [&>[aria-label='Close_dialog']]:top-4 [&>[aria-label='Close_dialog']]:right-5 [&>[aria-label='Close_dialog']]:flex [&>[aria-label='Close_dialog']]:size-8 [&>[aria-label='Close_dialog']]:items-center [&>[aria-label='Close_dialog']]:justify-center [&>[aria-label='Close_dialog']]:rounded-2xl [&>[aria-label='Close_dialog']]:p-0">
        <div className="border-foreground/[0.07] border-b-[0.667px] px-5 py-4 pr-16">
          <DialogTitle className="text-foreground font-[family-name:var(--font-display)] text-[16px] leading-6 font-semibold tracking-[-0.32px]">
            Request documents
          </DialogTitle>
          <DialogDescription className="text-muted pt-0.5 text-[12px] leading-4">
            Send a secure, time-limited upload link. No ECOMPEE account needed.
          </DialogDescription>
        </div>

        <div className="px-5 py-4">
          <Stepper step={step} />

          {step === 0 && (
            <div className="pt-5">
              <label className="block">
                <span className={cn(fieldLabel, "pb-1.5")}>Subcontractor</span>
                <span className="relative block">
                  <select
                    value={subcontractorId}
                    onChange={(event) => chooseSubcontractor(event.target.value)}
                    className={cn(fieldControl, "h-[40.667px] appearance-none pr-10 pl-[18px]")}
                  >
                    <option value="">Choose a subcontractor</option>
                    {subcontractors.map((item) => (
                      <option key={item.id} value={item.id}>
                        {item.name} — {industryLabel(item.industry)}
                      </option>
                    ))}
                  </select>
                  <ChevronDown
                    size={16}
                    aria-hidden="true"
                    className="text-foreground pointer-events-none absolute top-1/2 right-3 -translate-y-1/2"
                  />
                </span>
              </label>
              {subcontractors.length === 0 && (
                <EmptyState
                  className="mt-4"
                  title="No active subcontractors"
                  description="Add a subcontractor before requesting documents."
                />
              )}
              {subcontractor && (
                <div className={cn(infoCard, "mt-4")}>
                  <p className="text-foreground text-[11px] leading-[16.5px] font-medium">
                    {subcontractor.name}
                  </p>
                  <p className="text-muted pt-0.5 text-[11px] leading-[16.5px]">
                    {[subcontractor.contact, subcontractor.email, subcontractor.phone]
                      .filter(Boolean)
                      .join(" · ")}
                  </p>
                </div>
              )}
              {subcontractor && (
                <div role="group" aria-label="Workers included" className="pt-4">
                  <p className={fieldLabel}>Workers included (optional)</p>
                  {workers.length === 0 ? (
                    <p className="text-muted pt-1.5 text-[11px] leading-[16.5px]">
                      This subcontractor has no active workers.
                    </p>
                  ) : (
                    <div className="grid gap-1.5 pt-1.5 sm:grid-cols-2">
                      {workers.map((worker) => (
                        <label
                          key={worker.id}
                          className="border-foreground/[0.07] bg-foreground/[0.02] flex cursor-pointer items-center gap-2 rounded-xl border-[0.667px] p-2.5"
                        >
                          <input
                            type="checkbox"
                            className={checkbox}
                            checked={workerIds.includes(worker.id)}
                            onChange={(event) =>
                              setWorkerIds((current) =>
                                event.target.checked
                                  ? [...current, worker.id]
                                  : current.filter((id) => id !== worker.id),
                              )
                            }
                          />
                          <span className="min-w-0">
                            <span className="text-foreground block truncate text-[11px] leading-[16.5px] font-medium">
                              {worker.name}
                            </span>
                            <span className="text-muted block truncate text-[10px] leading-[15px]">
                              {worker.role}
                            </span>
                          </span>
                        </label>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {step === 1 && (
            <div className="pt-5">
              <p className="text-muted text-[11px] leading-[16.5px]">
                Edit the requirement list before sending. Starter items are editable examples, not
                legal advice.
              </p>
              {templatesError && (
                <EmptyState
                  className="mt-3"
                  title="Checklists could not be loaded"
                  description="You can still add custom documents below."
                />
              )}
              {templates &&
                groups.map((group) => (
                  <div key={group.key} className="pt-3">
                    {groups.length > 1 && (
                      <p className={cn(fieldLabel, "pb-1.5")}>
                        {group.workerId ? `Worker · ${group.label}` : `Company · ${group.label}`}
                      </p>
                    )}
                    {group.requirements.length === 0 ? (
                      <p className="border-foreground/[0.07] text-muted rounded-xl border-[0.667px] border-dashed px-3 py-2.5 text-[11px] leading-[16.5px]">
                        No {group.workerId ? "worker" : "company"} checklist items for this
                        industry.
                        {basePath && (
                          <>
                            {" "}
                            <Link href={`${basePath}/compliance`} className="text-accent underline">
                              Set up checklists
                            </Link>
                          </>
                        )}
                      </p>
                    ) : (
                      <div className="border-foreground/[0.07] max-h-[280px] overflow-y-auto rounded-xl border-[0.667px]">
                        {group.requirements.map((item, index) => {
                          const key = itemKey(group.workerId, item.id);
                          return (
                            <label
                              key={key}
                              className={cn(
                                "flex cursor-pointer items-center gap-2.5 px-3 py-2.5",
                                index > 0 && "border-foreground/5 border-t-[0.667px]",
                              )}
                            >
                              <input
                                type="checkbox"
                                className={checkbox}
                                checked={selected.has(key)}
                                onChange={() => toggle(key)}
                              />
                              <span className="text-foreground min-w-0 flex-1 text-[12px] leading-[18px]">
                                {item.name}
                              </span>
                              <span className="text-muted text-[9px] leading-[13.5px] tracking-[0.45px] uppercase">
                                Editable
                              </span>
                            </label>
                          );
                        })}
                      </div>
                    )}
                  </div>
                ))}
              {visibleCustom.length > 0 && (
                <div className="border-foreground/[0.07] mt-3 rounded-xl border-[0.667px]">
                  {visibleCustom.map((item, index) => (
                    <label
                      key={item.key}
                      className={cn(
                        "flex cursor-pointer items-center gap-2.5 px-3 py-2.5",
                        index > 0 && "border-foreground/5 border-t-[0.667px]",
                      )}
                    >
                      <input
                        type="checkbox"
                        className={checkbox}
                        checked={selected.has(item.key)}
                        onChange={() => toggle(item.key)}
                      />
                      <span className="text-foreground min-w-0 flex-1 text-[12px] leading-[18px]">
                        {item.name}
                        {item.workerId && (
                          <span className="text-muted">
                            {" "}
                            · {selectedWorkers.find((w) => w.id === item.workerId)?.name}
                          </span>
                        )}
                      </span>
                      <span className="text-muted text-[9px] leading-[13.5px] tracking-[0.45px] uppercase">
                        Custom
                      </span>
                      <button
                        type="button"
                        className="text-muted hover:text-danger text-[10px] leading-[15px]"
                        onClick={() =>
                          setCustomItems((current) => current.filter((c) => c.key !== item.key))
                        }
                        aria-label={`Remove ${item.name}`}
                      >
                        Remove
                      </button>
                    </label>
                  ))}
                </div>
              )}
              <div className="flex gap-2 pt-3">
                <Input
                  aria-label="Custom document requirement"
                  placeholder="Add a custom document requirement"
                  value={customName}
                  maxLength={160}
                  onChange={(event) => setCustomName(event.target.value)}
                  onKeyDown={(event) => {
                    if (event.key === "Enter") {
                      event.preventDefault();
                      addCustom();
                    }
                  }}
                  className={cn(
                    fieldControl,
                    "placeholder:text-foreground/35 h-[41.333px] min-w-0 flex-1 px-3.5",
                  )}
                />
                {selectedWorkers.length > 0 && (
                  <select
                    aria-label="Custom document applies to"
                    value={customTarget}
                    onChange={(event) => setCustomTarget(event.target.value)}
                    className={cn(fieldControl, "h-[41.333px] w-auto px-3 text-[12px]")}
                  >
                    <option value="company">Company</option>
                    {selectedWorkers.map((worker) => (
                      <option key={worker.id} value={worker.id}>
                        {worker.name}
                      </option>
                    ))}
                  </select>
                )}
                <Button
                  type="button"
                  variant="secondary"
                  onClick={addCustom}
                  className="border-foreground/10 bg-foreground/[0.06] text-foreground hover:bg-foreground/10 h-10 shrink-0 rounded-xl border-[0.667px] px-4 text-[14px] leading-5 font-semibold"
                >
                  <Plus size={16} aria-hidden="true" /> Add
                </Button>
              </div>
              <p className="text-accent pt-3 text-[10px] leading-[15px]">
                {selectedCount} {selectedCount === 1 ? "document" : "documents"} selected
              </p>
            </div>
          )}

          {step === 2 && subcontractor && (
            <div className="pt-5">
              <div className={infoCard}>
                <p className={cardLabel}>Recipient</p>
                <p className="text-foreground pt-1 text-[14px] leading-5 font-semibold">
                  {subcontractor.name}
                </p>
                <p className="text-muted text-[11px] leading-[16.5px]">
                  {selectedWorkers.length
                    ? `Company and ${selectedWorkers.map((worker) => worker.name).join(", ")}`
                    : "Company-level documents"}
                </p>
              </div>
              <div className={cn(infoCard, "mt-4")}>
                <p className={cardLabel}>Documents requested</p>
                <ul className="space-y-1 pt-1.5">
                  {reviewItems.map((item) => (
                    <li
                      key={item.key}
                      className="text-foreground flex items-center gap-1.5 text-[11px] leading-[16.5px]"
                    >
                      <Check size={12} aria-hidden="true" className="text-accent shrink-0" />
                      {item.name}
                      {item.worker && <span className="text-muted">· {item.worker}</span>}
                    </li>
                  ))}
                </ul>
              </div>
              <label className="block pt-4">
                <span className={cn(fieldLabel, "pb-1.5")}>Message</span>
                <textarea
                  value={message}
                  maxLength={1000}
                  rows={2}
                  onChange={(event) => setMessage(event.target.value)}
                  className={cn(fieldControl, "min-h-[74px] resize-y px-3.5 py-2.5 leading-5")}
                />
              </label>
              <div role="group" aria-label="Link expires in" className="pt-4">
                <p className={fieldLabel}>Link expires in</p>
                <div className="flex gap-1.5 pt-1.5">
                  {expiryOptions.map((days) => {
                    const active = expiresInDays === days;
                    return (
                      <button
                        key={days}
                        type="button"
                        aria-pressed={active}
                        onClick={() => setExpiresInDays(days)}
                        className={cn(
                          "h-9 rounded-xl border-[0.667px] px-3 text-[11px] leading-[16.5px] font-semibold",
                          active
                            ? "border-accent bg-accent text-accent-foreground"
                            : "border-foreground/[0.08] bg-foreground/[0.04] text-muted hover:text-foreground",
                        )}
                      >
                        {days} days
                      </button>
                    );
                  })}
                </div>
              </div>
              <p className="text-muted flex gap-1.5 pt-4 text-[10px] leading-[15px]">
                <Shield size={14} aria-hidden="true" className="mt-0.5 shrink-0" />
                Uploads will be marked Awaiting Review, never Accepted. A reviewer must make the
                decision.
              </p>
            </div>
          )}

          {step === 3 && issued && subcontractor && (
            <IssuedLinkPanel issued={issued} subcontractorName={subcontractor.name} />
          )}
        </div>

        <DialogFooter>
          {step === 0 && (
            <>
              <Button
                type="button"
                variant="ghost"
                className={footerGhost}
                onClick={() => close(false)}
              >
                Cancel
              </Button>
              <Button
                type="button"
                className={footerPrimary}
                disabled={!subcontractor || (!templates && !templatesError)}
                onClick={goToDocuments}
              >
                <ChevronRight size={16} aria-hidden="true" /> Continue
              </Button>
            </>
          )}
          {step === 1 && (
            <>
              <Button
                type="button"
                variant="ghost"
                className={footerGhost}
                onClick={() => setStep(0)}
              >
                Back
              </Button>
              <Button
                type="button"
                className={footerPrimary}
                disabled={selectedCount === 0}
                onClick={() => setStep(2)}
              >
                <ChevronRight size={16} aria-hidden="true" /> Continue
              </Button>
            </>
          )}
          {step === 2 && (
            <>
              <Button
                type="button"
                variant="ghost"
                className={footerGhost}
                disabled={sending}
                onClick={() => setStep(1)}
              >
                Back
              </Button>
              <Button type="button" className={footerPrimary} disabled={sending} onClick={send}>
                <Send size={16} aria-hidden="true" />
                {sending ? "Sending…" : "Send secure link"}
              </Button>
            </>
          )}
          {step === 3 && (
            <Button
              type="button"
              variant="ghost"
              className={footerGhost}
              onClick={() => close(false)}
            >
              Close
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
