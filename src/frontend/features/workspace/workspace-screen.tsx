"use client";

import { useEffect, useState, type FormEvent } from "react";
import { toast } from "sonner";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  CircleAlert,
  ClipboardList,
  FileClock,
  FileText,
  ShieldCheck,
} from "lucide-react";
import { Button } from "@/frontend/components/ui/button";
import { Card } from "@/frontend/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/frontend/components/ui/dialog";
import { Input } from "@/frontend/components/ui/input";
import { useWorkspaceState } from "@/frontend/features/workspace/workspace-state-provider";
import { EmptyState } from "@/frontend/components/shared/empty-state";
import type { WorkspaceSubcontractor } from "@/frontend/features/workspace/workspace-state";
import { CompanyOverview } from "@/frontend/features/workspace/company-overview";
import { WorkersOverview } from "@/frontend/features/workspace/workers-overview";
import { DocumentsOverview } from "@/frontend/features/workspace/documents-overview";
import { SubcontractorsOverview } from "@/frontend/features/workspace/subcontractors-overview";
import { TeamOverview } from "./team-overview";
import { ChecklistOverview } from "./checklist-overview";
import { RequestsOverview } from "@/frontend/features/workspace/requests-overview";
import { ReportsOverview } from "@/frontend/features/workspace/reports-overview";
import { WorkspaceSettings } from "@/frontend/features/workspace/workspace-settings";
import { WorkspaceBilling } from "@/frontend/features/workspace/workspace-billing";
import { DocumentDetail } from "@/frontend/features/workspace/document-detail";
import { SubcontractorDetail } from "@/frontend/features/workspace/subcontractor-detail";
import { WorkerDetail } from "@/frontend/features/workspace/worker-detail";
import { WorkspaceProfile } from "@/frontend/features/workspace/workspace-profile";
import { ImportWizard } from "./import-wizard";
import { WorkspaceUnavailable } from "@/frontend/features/workspace/unavailable";
import {
  industryOptions as starterIndustryOptions,
  type IndustryOption,
} from "@/shared/validations/industry";
import { listIndustries } from "@/frontend/services/industries";
import {
  archiveSubcontractor,
  listSubcontractors,
  saveSubcontractor,
} from "@/frontend/services/subcontractors";
import {
  archiveWorker,
  createWorker,
  listWorkers,
  updateWorker,
} from "@/frontend/services/workers";

type Role = "contractor" | "reviewer";
type Props = {
  role: Role;
  path: string[];
  basePath: string;
  organizationId: string;
  userName?: string | null;
  userEmail?: string | null;
  workspaceName?: string;
};

const workerRoles = ["Operative", "Supervisor", "Technician"];

function PageHeading({
  title,
  subtitle,
  action,
}: {
  title: string;
  subtitle: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="workspace-page-heading">
      <div>
        <p className="eyebrow">{title === "Overview" ? "Welcome" : "Workspace"}</p>
        <h1>{title}</h1>
        <p>{subtitle}</p>
      </div>
      {action}
    </div>
  );
}

function Metric({
  label,
  value,
  detail,
  icon: Icon,
  tone = "green",
}: {
  label: string;
  value: string | number;
  detail: string;
  icon: typeof FileText;
  tone?: string;
}) {
  return (
    <Card className="metric-card">
      <span className={`metric-icon ${tone}`}>
        <Icon size={17} />
      </span>
      <span className="metric-label">{label}</span>
      <strong>{value}</strong>
      <small>{detail}</small>
    </Card>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="workspace-field">
      <span>{label}</span>
      {children}
    </label>
  );
}

export function WorkspaceScreen({
  role,
  path,
  basePath,
  organizationId,
  userName,
  userEmail,
  workspaceName,
}: Props) {
  const router = useRouter();
  const [displayName, setDisplayName] = useState(userName || "Signed-in user");
  const rolePath = basePath;
  const { state, dispatch } = useWorkspaceState();
  const [dialog, setDialog] = useState("");
  const [selected, setSelected] = useState("");
  const [recordsStatus, setRecordsStatus] = useState<"loading" | "ready" | "unavailable">(
    "loading",
  );
  const [industries, setIndustries] = useState<IndustryOption[]>([...starterIndustryOptions]);
  const [importType, setImportType] = useState<"subcontractors" | "workers" | "requirements">(
    "subcontractors",
  );
  const page = path.join("/") || "overview";
  const selectedSubcontractor = state.subcontractors.find((item) => item.id === selected);
  const selectedWorker = state.workers.find((item) => item.id === selected);
  const referenceForm = [
    "subcontractor",
    "edit-subcontractor",
    "worker",
    "edit-worker",
    "import",
  ].includes(dialog);

  useEffect(() => {
    if (role === "reviewer") return;
    const loadRecords = async () => {
      try {
        const [
          activeSubcontractorPayload,
          archivedSubcontractorPayload,
          activeWorkerPayload,
          archivedWorkerPayload,
          industryPayload,
        ] = await Promise.all([
          listSubcontractors(organizationId),
          listSubcontractors(organizationId, "archived"),
          listWorkers(organizationId),
          listWorkers(organizationId, "archived"),
          listIndustries(organizationId),
        ]);
        setIndustries(industryPayload.industries);
        dispatch({ type: "load-industries", records: industryPayload.industries });
        const mapSubcontractor = (
          item: Omit<WorkspaceSubcontractor, "status"> & { status: "active" | "archived" },
        ) =>
          ({
            ...item,
            status: item.status === "archived" ? ("Archived" as const) : ("Active" as const),
          }) satisfies WorkspaceSubcontractor;
        const subcontractors = [
          ...activeSubcontractorPayload.subcontractors,
          ...archivedSubcontractorPayload.subcontractors,
        ].map(mapSubcontractor);
        dispatch({ type: "load-subcontractors", records: subcontractors });
        dispatch({
          type: "load-workers",
          records: [...activeWorkerPayload.workers, ...archivedWorkerPayload.workers],
        });
        setRecordsStatus("ready");
      } catch (error) {
        setRecordsStatus("unavailable");
        toast.error(
          error instanceof Error
            ? error.message
            : "Workspace records could not be loaded. Try refreshing the page.",
        );
      }
    };
    void loadRecords();
  }, [dispatch, organizationId, role]);

  async function submitForm(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const name = String(data.get("name") ?? "").trim();
    if (dialog === "subcontractor" || dialog === "edit-subcontractor") {
      const record = {
        name,
        industry: String(data.get("industry")),
        contact: String(data.get("contact") ?? "").trim(),
        email: String(data.get("email") ?? "").trim(),
        phone: String(data.get("phone") ?? "").trim(),
        address: String(data.get("address") ?? "").trim(),
        notes: String(data.get("notes") ?? "").trim(),
      };
      const editing = dialog === "edit-subcontractor" && selectedSubcontractor;
      try {
        const payload = await saveSubcontractor(
          organizationId,
          record,
          editing ? selectedSubcontractor.id : undefined,
        );
        if (editing) {
          dispatch({ type: "update-subcontractor", id: selectedSubcontractor.id, record });
          toast.success("Subcontractor updated.");
        } else {
          dispatch({
            type: "add-subcontractor",
            record: { ...payload.record, status: "Active" },
          });
          toast.success("Subcontractor added.");
        }
      } catch (error) {
        toast.error(
          error instanceof Error ? error.message : "Subcontractor could not be saved. Try again.",
        );
        return;
      }
    } else if (dialog === "worker" || dialog === "edit-worker") {
      const company = state.subcontractors.find(
        (item) => item.id === String(data.get("companyId")),
      );
      if (!company) return;
      const workerInput = {
        name,
        industry: String(data.get("industry")),
        role: String(data.get("role")),
        subcontractorId: company.id,
      };
      try {
        if (dialog === "edit-worker") {
          if (!selectedWorker) return;
          const payload = await updateWorker(organizationId, selectedWorker.id, workerInput);
          dispatch({ type: "update-worker", id: selectedWorker.id, record: payload.record });
          toast.success("Worker updated.");
        } else {
          const payload = await createWorker(organizationId, workerInput);
          dispatch({ type: "add-worker", record: payload.record });
          toast.success("Worker added.");
        }
      } catch (error) {
        toast.error(
          error instanceof Error ? error.message : "Worker could not be saved. Try again.",
        );
        return;
      }
    }
    setDialog("");
  }

  let content: React.ReactNode;
  if (page === "overview" && role === "contractor") {
    content = (
      <CompanyOverview
        basePath={rolePath}
        workspaceName={workspaceName}
        userName={userName}
        recordsStatus={recordsStatus}
        onAdd={() => {
          setDialog("subcontractor");
        }}
      />
    );
  } else if (page === "overview" && role === "reviewer") {
    content = (
      <>
        <PageHeading
          title="Reviewer dashboard"
          subtitle="Review submitted evidence and follow upcoming document expiries."
        />
        <div className="metric-grid">
          <Metric
            label="Awaiting review"
            value="—"
            detail="Review data unavailable"
            icon={ClipboardList}
          />
          <Metric
            label="Expiring / expired"
            value="—"
            detail="Expiry data unavailable"
            icon={FileClock}
          />
          <Metric
            label="Accepted"
            value="—"
            detail="Document data unavailable"
            icon={ShieldCheck}
          />
          <Metric
            label="Replacement requested"
            value="—"
            detail="Document data unavailable"
            icon={CircleAlert}
          />
        </div>
        <EmptyState
          title="Review data unavailable"
          description="Document review and expiry records will appear here when their API workflows are connected."
        />
      </>
    );
  } else if (page === "subcontractors") {
    content = (
      <SubcontractorsOverview
        basePath={rolePath}
        editable={role !== "reviewer"}
        recordsStatus={recordsStatus}
        onAdd={() => {
          setDialog("subcontractor");
        }}
        onImport={
          organizationId
            ? () => {
                setImportType("subcontractors");
                setDialog("import");
              }
            : undefined
        }
        onArchive={(id) => {
          setSelected(id);
          setDialog("archive-sub");
        }}
      />
    );
  } else if (page.startsWith("subcontractors/")) {
    const sub = state.subcontractors.find((item) => item.id === page.split("/")[1]);
    content = sub ? (
      <SubcontractorDetail
        sub={sub}
        basePath={rolePath}
        organizationId={organizationId}
        editable={role !== "reviewer"}
        onArchive={() => {
          setSelected(sub.id);
          setDialog("archive-sub");
        }}
        onEdit={() => {
          setSelected(sub.id);
          setDialog("edit-subcontractor");
        }}
        onWorker={() => {
          setSelected(sub.id);
          setDialog("worker");
        }}
      />
    ) : (
      <NotFound title="Subcontractor not found" />
    );
  } else if (page === "workers") {
    content = (
      <WorkersOverview
        basePath={rolePath}
        canAdd={role !== "reviewer"}
        recordsStatus={recordsStatus}
        onAdd={() => {
          setSelected("");
          setDialog("worker");
        }}
        onImport={
          organizationId
            ? () => {
                setImportType("workers");
                setDialog("import");
              }
            : undefined
        }
        onEdit={(id) => {
          setSelected(id);
          setDialog("edit-worker");
        }}
        onArchive={(id) => {
          setSelected(id);
          setDialog("archive-worker");
        }}
      />
    );
  } else if (page.startsWith("workers/")) {
    const worker = state.workers.find((item) => item.id === page.split("/")[1]);
    content = worker ? (
      <WorkerDetail
        worker={worker}
        basePath={rolePath}
        organizationId={organizationId}
        canEdit={role !== "reviewer"}
        onEdit={(id) => {
          setSelected(id);
          setDialog("edit-worker");
        }}
        onArchive={(id) => {
          setSelected(id);
          setDialog("archive-worker");
        }}
        onAdd={() => {
          setSelected("");
          setDialog("worker");
        }}
      />
    ) : (
      <NotFound title="Worker not found" />
    );
  } else if (page === "documents" || page === "documents/review") {
    content = (
      <DocumentsOverview
        organizationId={organizationId}
        basePath={rolePath}
        review={page === "documents/review"}
      />
    );
  } else if (page === "documents/expiry") {
    content = <WorkspaceUnavailable title="Document expiry" />;
  } else if (page.startsWith("documents/") && page.split("/").length === 2) {
    content = (
      <DocumentDetail
        organizationId={organizationId}
        basePath={rolePath}
        documentId={page.split("/")[1]}
        canReview
      />
    );
  } else if (page === "requests" || page === "request") {
    content = (
      <RequestsOverview
        organizationId={organizationId}
        basePath={rolePath}
        canManage={role !== "reviewer"}
        startWithNewRequest={page === "request"}
      />
    );
  } else if (page === "compliance") {
    content = (
      <ChecklistOverview
        editable={role !== "reviewer"}
        organizationId={organizationId}
        onIndustryCreated={(industry) => {
          setIndustries((current) =>
            current.some((item) => item.value === industry.value)
              ? current
              : [...current, industry],
          );
          dispatch({
            type: "load-industries",
            records: state.industries.some((item) => item.value === industry.value)
              ? state.industries
              : [...state.industries, industry],
          });
        }}
        onIndustryUpdated={(industry) => {
          setIndustries((current) =>
            current.map((item) => (item.id === industry.id ? industry : item)),
          );
          dispatch({ type: "upsert-industry", record: industry });
        }}
        onImport={
          organizationId
            ? () => {
                setImportType("requirements");
                setDialog("import");
              }
            : undefined
        }
      />
    );
  } else if (page === "reports") {
    content = <ReportsOverview />;
  } else if (page === "training") {
    content = <WorkspaceUnavailable title="Training enquiries" />;
  } else if (page === "team" && role === "contractor" && organizationId) {
    content = <TeamOverview organizationId={organizationId} />;
  } else if (page === "team" || page === "users") {
    content = <WorkspaceUnavailable title="Team" />;
  } else if (page === "billing" && role === "contractor") {
    content = <WorkspaceBilling workspaceName={workspaceName} />;
  } else if (page === "billing" || page === "subscriptions") {
    content = <WorkspaceUnavailable title="Billing" />;
  } else if (page === "profile") {
    content = (
      <WorkspaceProfile
        userName={displayName}
        userEmail={userEmail}
        workspaceName={workspaceName}
        role={role}
        onNameChange={setDisplayName}
      />
    );
  } else if (page === "settings") {
    content = <WorkspaceSettings workspaceName={workspaceName} />;
  } else if (
    ["notifications", "audit-logs", "document-status", "customers", "subscriptions"].includes(page)
  ) {
    content = <WorkspaceUnavailable title={page.replaceAll("-", " ")} />;
  } else if (page.startsWith("request/")) {
    content = <WorkspaceUnavailable title="Document requests" />;
  } else {
    content = <NotFound title="Page not found" />;
  }

  return (
    <>
      {content}
      <Dialog open={Boolean(dialog)} onOpenChange={(open) => !open && setDialog("")}>
        <DialogContent
          className={
            referenceForm
              ? "max-h-[calc(100dvh-2rem)] max-w-[560px] overflow-y-auto p-0"
              : undefined
          }
        >
          <div className={referenceForm ? "border-b border-[var(--border)] px-5 py-4" : ""}>
            <DialogTitle className={referenceForm ? "text-card-title font-semibold" : undefined}>
              {dialog === "subcontractor"
                ? "Add subcontractor"
                : dialog === "edit-subcontractor"
                  ? "Edit subcontractor"
                  : dialog === "worker"
                    ? "Add worker"
                    : dialog === "edit-worker"
                      ? "Edit worker"
                      : dialog === "archive-sub"
                        ? "Archive subcontractor?"
                        : dialog === "archive-worker"
                          ? "Archive worker?"
                          : "Import workspace data"}
            </DialogTitle>
            <DialogDescription
              className={referenceForm ? "text-body-small mt-1 text-[var(--muted)]" : undefined}
            >
              {dialog === "subcontractor"
                ? "Create the company record first. Requirements and workers come next."
                : dialog === "edit-subcontractor"
                  ? "Update the company record and contact details."
                  : dialog === "worker"
                    ? "Link each worker to the correct subcontractor and keep their training separate from company insurance."
                    : dialog === "edit-worker"
                      ? "Update the worker record and its subcontractor link."
                      : dialog === "import"
                        ? "Use an ECOMPEE template to validate and explicitly confirm an import."
                        : "Update the workspace record."}
            </DialogDescription>
          </div>
          {dialog === "import" ? (
            organizationId ? (
              <ImportWizard
                organizationId={organizationId}
                initialType={importType}
                onComplete={() => window.location.reload()}
              />
            ) : (
              <EmptyState title="Imports require a connected workspace" />
            )
          ) : ["subcontractor", "edit-subcontractor", "worker", "edit-worker"].includes(dialog) ? (
            <form
              className={`dialog-form ${referenceForm ? "px-5 py-5" : ""}`}
              onSubmit={submitForm}
            >
              {(dialog === "subcontractor" || dialog === "edit-subcontractor") && (
                <>
                  <Field label="Company name">
                    <Input
                      required
                      name="name"
                      placeholder="e.g. Halton Electrical Ltd"
                      defaultValue={
                        dialog === "edit-subcontractor" ? selectedSubcontractor?.name : undefined
                      }
                    />
                  </Field>
                  <div className="form-grid">
                    <Field label="Industry">
                      <select
                        required
                        name="industry"
                        defaultValue={
                          dialog === "edit-subcontractor"
                            ? selectedSubcontractor?.industry
                            : "construction"
                        }
                      >
                        {industries
                          .filter(
                            (option) =>
                              option.status !== "archived" ||
                              option.value === selectedSubcontractor?.industry,
                          )
                          .map((option) => (
                            <option key={option.value} value={option.value}>
                              {option.label}
                            </option>
                          ))}
                      </select>
                    </Field>
                    <Field label="Primary contact">
                      <Input
                        required
                        name="contact"
                        placeholder="Full name"
                        defaultValue={
                          dialog === "edit-subcontractor"
                            ? selectedSubcontractor?.contact
                            : undefined
                        }
                      />
                    </Field>
                  </div>
                  <div className="form-grid">
                    <Field label="Email">
                      <Input
                        required
                        type="email"
                        name="email"
                        placeholder="name@company.co.uk"
                        defaultValue={
                          dialog === "edit-subcontractor" ? selectedSubcontractor?.email : undefined
                        }
                      />
                    </Field>
                    <Field label="Phone">
                      <Input
                        name="phone"
                        type="tel"
                        placeholder="+44 161 555 0000"
                        defaultValue={
                          dialog === "edit-subcontractor" ? selectedSubcontractor?.phone : undefined
                        }
                      />
                    </Field>
                  </div>
                  <Field label="Address">
                    <Input
                      name="address"
                      placeholder="Registered or site address"
                      defaultValue={
                        dialog === "edit-subcontractor" ? selectedSubcontractor?.address : undefined
                      }
                    />
                  </Field>
                  <Field label="Notes">
                    <textarea
                      name="notes"
                      rows={3}
                      placeholder="Scope, package or anything the team should know"
                      defaultValue={
                        dialog === "edit-subcontractor" ? selectedSubcontractor?.notes : undefined
                      }
                    />
                  </Field>
                </>
              )}
              {(dialog === "worker" || dialog === "edit-worker") && (
                <Field label="Name">
                  <Input
                    required
                    name="name"
                    placeholder="Full name"
                    defaultValue={dialog === "edit-worker" ? selectedWorker?.name : undefined}
                  />
                </Field>
              )}
              {(dialog === "worker" || dialog === "edit-worker") && (
                <>
                  <div className="form-grid">
                    <Field label="Industry">
                      <select
                        required
                        name="industry"
                        defaultValue={
                          selectedWorker?.industry ??
                          (industries.some(
                            (option) =>
                              option.value === selectedSubcontractor?.industry &&
                              option.status !== "archived",
                          )
                            ? selectedSubcontractor?.industry
                            : (industries.find((option) => option.status !== "archived")?.value ??
                              "construction"))
                        }
                      >
                        {industries
                          .filter(
                            (option) =>
                              option.status !== "archived" ||
                              option.value === selectedWorker?.industry,
                          )
                          .map((option) => (
                            <option key={option.value} value={option.value}>
                              {option.label}
                            </option>
                          ))}
                      </select>
                    </Field>
                    <Field label="Role">
                      <select
                        name="role"
                        defaultValue={selectedWorker?.role ?? "Operative"}
                        required
                      >
                        {workerRoles.map((role) => (
                          <option key={role}>{role}</option>
                        ))}
                      </select>
                    </Field>
                  </div>
                  <Field label="Subcontractor">
                    <select
                      name="companyId"
                      defaultValue={selectedWorker?.companyId ?? selected ?? ""}
                      required
                    >
                      <option value="">Select a subcontractor</option>
                      {state.subcontractors
                        .filter((s) => s.status !== "Archived")
                        .map((s) => (
                          <option key={s.id} value={s.id}>
                            {s.name}
                          </option>
                        ))}
                    </select>
                  </Field>
                </>
              )}
              <div
                className={`dialog-actions ${referenceForm ? "border-t border-[var(--border)] pt-4" : ""}`}
              >
                <Button type="button" variant="secondary" onClick={() => setDialog("")}>
                  Cancel
                </Button>
                <Button type="submit">
                  {dialog === "subcontractor"
                    ? "Add subcontractor"
                    : dialog === "edit-subcontractor"
                      ? "Save changes"
                      : dialog === "edit-worker"
                        ? "Save worker"
                        : "Add worker"}
                </Button>
              </div>
            </form>
          ) : dialog === "archive-sub" || dialog === "archive-worker" ? (
            <div className="dialog-form">
              <p>
                This archives the record and removes it from active workspace lists. The record
                remains available in the archived view.
              </p>
              <div className="dialog-actions">
                <Button
                  variant="destructive"
                  onClick={async () => {
                    if (organizationId) {
                      try {
                        if (dialog === "archive-sub") {
                          await archiveSubcontractor(organizationId, selected);
                        } else {
                          await archiveWorker(organizationId, selected);
                        }
                        toast.success("Record archived.");
                      } catch (error) {
                        toast.error(
                          error instanceof Error
                            ? error.message
                            : "Record could not be archived. Try again.",
                        );
                        return;
                      }
                    }
                    dispatch({
                      type: dialog === "archive-sub" ? "archive-subcontractor" : "archive-worker",
                      id: selected,
                    });
                    setDialog("");
                    if (dialog === "archive-worker" && page.startsWith("workers/")) {
                      router.push(`${rolePath}/workers`);
                    }
                  }}
                >
                  Archive record
                </Button>
                <Button variant="secondary" onClick={() => setDialog("")}>
                  Keep active
                </Button>
              </div>
            </div>
          ) : null}
        </DialogContent>
      </Dialog>
    </>
  );
}

function NotFound({ title }: { title: string }) {
  return (
    <div className="empty-state route-empty">
      <span>
        <FileText size={19} />
      </span>
      <h2>{title}</h2>
      <p>Choose a page from the workspace navigation to continue.</p>
      <Link className="subtle-link" href="/workspace">
        Return to workspace <ArrowRight size={14} />
      </Link>
    </div>
  );
}
