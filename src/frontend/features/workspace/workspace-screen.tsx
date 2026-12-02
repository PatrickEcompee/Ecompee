"use client";

import { useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import {
  Activity,
  ArrowRight,
  Building2,
  CheckCircle2,
  CircleAlert,
  ClipboardList,
  FileClock,
  FileText,
  Plus,
  Send,
  ShieldCheck,
  Users,
  UsersRound,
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
import { DataGrid, StatusBadge, type GridRow } from "@/frontend/features/workspace/data-grid";
import { useWorkspaceState } from "@/frontend/features/workspace/workspace-state-provider";
import { EmptyState } from "@/frontend/components/shared/empty-state";
import type { MockDocument, MockSubcontractor, MockWorker } from "@/frontend/features/workspace/workspace-state";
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
import { DocumentDetail, DocumentDetailUnavailable } from "@/frontend/features/workspace/document-detail";
import { SubcontractorDetail } from "@/frontend/features/workspace/subcontractor-detail";
import { WorkerDetail } from "@/frontend/features/workspace/worker-detail";
import { WorkspaceProfile } from "@/frontend/features/workspace/workspace-profile";
import { RequestWizard } from "@/frontend/features/workspace/request-wizard";
import { ImportWizard } from "./import-wizard";
import { archiveSubcontractor, listSubcontractors, saveSubcontractor } from "@/frontend/services/subcontractors";
import { archiveWorker, createWorker, listWorkers } from "@/frontend/services/workers";

type Role = "contractor" | "reviewer" | "admin";
type Props = { role: Role; path: string[]; basePath?: string; organizationId?: string; userName?: string | null; userEmail?: string | null; workspaceName?: string };

const newId = (prefix: string) => `${prefix}-${Date.now()}`;
const tradeOptions = ["Electrical", "Roofing", "Maintenance", "Scaffolding", "Groundworks", "Demolition"];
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

export function WorkspaceScreen({ role, path, basePath, organizationId, userName, userEmail, workspaceName }: Props) {
  const rolePath = basePath ?? `/dev-preview/${role}`;
  const { state, dispatch } = useWorkspaceState();
  const [dialog, setDialog] = useState("");
  const [selected, setSelected] = useState("");
  const [notice, setNotice] = useState("");
  const [recordsStatus, setRecordsStatus] = useState<"loading" | "ready" | "unavailable">(
    organizationId ? "loading" : "ready",
  );
  const [rejectReason, setRejectReason] = useState("");
  const [importType, setImportType] = useState<"subcontractors" | "workers" | "requirements" | "staff">("subcontractors");
  const page = path.join("/") || "overview";
  const selectedSubcontractor = state.subcontractors.find((item) => item.id === selected);
  const referenceForm = ["subcontractor", "edit-subcontractor", "worker", "import"].includes(dialog);
  const admin = role === "admin";
  const documents = state.documents;
  const awaiting = documents.filter((doc) => doc.status === "Awaiting Review");
  const expiring = documents.filter((doc) => doc.status === "Expiring" || doc.status === "Expired");
  const activeSubcontractors = state.subcontractors.filter((item) => item.status !== "Archived");

  useEffect(() => {
    if (!organizationId) return;
    const loadRecords = async () => {
      try {
        const [activeSubcontractorPayload, archivedSubcontractorPayload, activeWorkerPayload, archivedWorkerPayload] = await Promise.all([
          listSubcontractors(organizationId), listSubcontractors(organizationId, "archived"),
          listWorkers(organizationId), listWorkers(organizationId, "archived"),
        ]);
        const mapSubcontractor = (item: Omit<MockSubcontractor, "status"> & { status: "active" | "archived" }) => ({
          ...item, status: item.status === "archived" ? "Archived" as const : "Active" as const,
        } satisfies MockSubcontractor);
        const subcontractors = [...activeSubcontractorPayload.subcontractors, ...archivedSubcontractorPayload.subcontractors].map(mapSubcontractor);
        dispatch({ type: "load-subcontractors", records: subcontractors });
        dispatch({ type: "load-workers", records: [...activeWorkerPayload.workers, ...archivedWorkerPayload.workers] });
        setRecordsStatus("ready");
      } catch (error) {
        setRecordsStatus("unavailable");
        setNotice(error instanceof Error ? error.message : "Workspace records could not be loaded. Try refreshing the page.");
      }
    };
    void loadRecords();
  }, [dispatch, organizationId]);

  const docRows = (items: MockDocument[], base = "documents"): GridRow[] =>
    items.map((doc) => ({
      id: doc.id,
      searchText: `${doc.owner} ${doc.type} ${doc.status}`,
      status: doc.status,
      sortValues: [doc.owner, doc.type, doc.uploaded, doc.expiry, doc.status],
      href: `${rolePath}/${base}/${doc.id}`,
      values: [
        <span className="table-record" key={`${doc.id}-name`}>
          <strong>{doc.type}</strong>
          <small>{doc.owner}</small>
        </span>,
        <span key={`${doc.id}-owner`}>{doc.ownerType}</span>,
        <span key={`${doc.id}-uploaded`}>{doc.uploaded}</span>,
        <span key={`${doc.id}-expiry`}>{doc.expiry}</span>,
        <StatusBadge key={`${doc.id}-status`} status={doc.status} />,
      ],
    }));

  const orgRows: GridRow[] = state.organizations.map((org) => ({
    id: org.id,
    searchText: `${org.name} ${org.admin} ${org.plan}`,
    status: org.status,
    sortValues: [org.name, org.admin, org.plan, String(org.users), org.status],
    href: `${rolePath}/customers/${org.id}`,
    values: [
      <span className="table-record" key={`${org.id}-name`}>
        <strong>{org.name}</strong>
        <small>{org.admin}</small>
      </span>,
      org.plan,
      `${org.users} users`,
      <StatusBadge key={`${org.id}-status`} status={org.status} />,
    ],
  }));
  const teamRows: GridRow[] = state.team.map((member) => ({
    id: member.id,
    searchText: `${member.name} ${member.email} ${member.role}`,
    status: member.status,
    sortValues: [member.name, member.email, member.role, member.status],
    values: [
      <span className="table-record" key={`${member.id}-name`}>
        <strong>{member.name}</strong>
        <small>{member.email}</small>
      </span>,
      member.role,
      <StatusBadge key={`${member.id}-status`} status={member.status} />,
    ],
  }));

  async function submitForm(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const name = String(data.get("name") ?? "").trim();
    if (dialog === "subcontractor" || dialog === "edit-subcontractor") {
      const record = {
        name,
        trade: String(data.get("trade")),
        contact: String(data.get("contact") ?? "").trim(),
        email: String(data.get("email") ?? "").trim(),
        phone: String(data.get("phone") ?? "").trim(),
        address: String(data.get("address") ?? "").trim(),
        notes: String(data.get("notes") ?? "").trim(),
      };
      if (organizationId) {
        const editing = dialog === "edit-subcontractor" && selectedSubcontractor;
        try {
          const payload = await saveSubcontractor(organizationId, record, editing ? selectedSubcontractor.id : undefined);
          if (editing) {
            dispatch({ type: "update-subcontractor", id: selectedSubcontractor.id, record });
          } else {
            dispatch({ type: "add-subcontractor", record: { ...payload.record, status: "Active" } });
          }
        } catch (error) {
          setNotice(error instanceof Error ? error.message : "Subcontractor could not be saved. Try again."); return;
        }
      } else if (dialog === "edit-subcontractor" && selectedSubcontractor) {
        dispatch({
          type: "update-subcontractor",
          id: selectedSubcontractor.id,
          record,
        });
      } else if (dialog === "subcontractor") {
        dispatch({
          type: "add-subcontractor",
          record: {
            id: newId("sub"),
            ...record,
            status: "Review",
            workers: 0,
          } satisfies MockSubcontractor,
        });
      }
    } else if (dialog === "worker") {
      const company = state.subcontractors.find(
        (item) => item.id === String(data.get("companyId")),
      );
      if (!company) return;
      const workerInput = {
        name,
        trade: String(data.get("trade")),
        role: String(data.get("role")),
        subcontractorId: company.id,
      };
      if (organizationId) {
        try {
          const payload = await createWorker(organizationId, workerInput);
          dispatch({ type: "add-worker", record: payload.record });
        } catch (error) {
          setNotice(error instanceof Error ? error.message : "Worker could not be saved. Try again."); return;
        }
      } else dispatch({
        type: "add-worker",
        record: {
          id: newId("wrk"),
          name,
          trade: String(data.get("trade")),
          role: String(data.get("role")),
          companyId: company.id,
          company: company.name,
          status: "Active",
        } satisfies MockWorker,
      });
    } else if (dialog === "invite") {
      dispatch({
        type: "add-team-member",
        record: {
          id: newId("team"),
          name,
          email: String(data.get("email")),
          role: String(data.get("role")) as "Admin" | "Reviewer" | "Staff",
          status: "Invited",
        },
      });
    } else if (dialog === "training") {
      setNotice(
        "Training enquiry previewed. No email was sent; the live flow requires consent and the agreed All Action Safety email configuration.",
      );
    } else if (dialog === "request") {
      setNotice("Document request previewed. No upload link was created or sent.");
    }
    setDialog("");
  }

  function actionButton(text: string, kind: string) {
    return (
      <Button
        onClick={() => {
          setNotice("");
          setDialog(kind);
        }}
      >
        <Plus size={15} />
        {text}
      </Button>
    );
  }

  const grid = (title: string, columns: string[], rows: GridRow[], action?: React.ReactNode, unavailable = false) => (
    <DataGrid
      title={title}
      columns={columns}
      rows={rows}
      toolbarAction={action}
      emptyTitle={unavailable ? "Document data unavailable" : undefined}
      emptyText={unavailable ? "Document records are not connected to this workspace yet." : undefined}
    />
  );
  const stats = admin
    ? [
        {
          label: "Customer workspaces",
          value: state.organizations.length,
          detail: "Across the platform",
          icon: Building2,
        },
        {
          label: "Active subscriptions",
          value: state.organizations.filter((org) => org.status === "Active").length,
          detail: "Across the platform",
          icon: ShieldCheck,
        },
        {
          label: "Platform users",
          value: state.organizations.reduce((n, org) => n + org.users, 0),
          detail: "Across customer tenants",
          icon: Users,
        },
        {
          label: "Audit events",
          value: state.activities.length,
          detail: "Recent platform activity",
          icon: Activity,
        },
      ]
    : [
        {
          label: "Subcontractors",
          value: activeSubcontractors.length,
          detail: `${activeSubcontractors.filter((s) => s.status === "Action Needed").length} need attention`,
          icon: Building2,
        },
        {
          label: "Active workers",
          value: state.workers.filter((w) => w.status === "Active").length,
          detail: `Across ${activeSubcontractors.length} companies`,
          icon: UsersRound,
        },
        {
          label: "Awaiting review",
          value: awaiting.length,
          detail: "Manual review required",
          icon: ClipboardList,
        },
        {
          label: "Expiring / expired",
          value: expiring.length,
          detail: "Check upcoming dates",
          icon: FileClock,
        },
      ];

  let content: React.ReactNode;
  if (page === "overview" && role === "contractor") {
    content = <CompanyOverview basePath={rolePath} workspaceName={workspaceName} userName={userName} recordsStatus={recordsStatus} documentDataAvailable={!organizationId} onAdd={() => { setNotice(""); setDialog("subcontractor"); }} />;
  } else if (page === "overview" && role === "reviewer") {
    content = (
      <>
        <PageHeading
          title="Reviewer dashboard"
          subtitle="Review submitted evidence and follow upcoming document expiries."
        />
        <div className="metric-grid">
          <Metric label="Awaiting review" value={organizationId ? "-" : awaiting.length} detail={organizationId ? "Document data is not connected" : "Evidence ready for review"} icon={ClipboardList} />
          <Metric label="Expiring / expired" value={organizationId ? "-" : expiring.length} detail={organizationId ? "Document data is not connected" : "Dates needing attention"} icon={FileClock} />
          <Metric label="Accepted" value={organizationId ? "-" : documents.filter((doc) => doc.status === "Accepted").length} detail={organizationId ? "Document data is not connected" : "Accepted evidence"} icon={ShieldCheck} />
          <Metric label="Replacement requested" value={organizationId ? "-" : documents.filter((doc) => doc.status === "Rejected").length} detail={organizationId ? "Document data is not connected" : "Evidence returned for replacement"} icon={CircleAlert} />
        </div>
        <div className="overview-grid">
          <section className="data-card attention-card">
            <div className="data-card-toolbar"><h2>Review next</h2><span className="attention-count">{organizationId ? "—" : awaiting.length}</span></div>
            {organizationId ? <EmptyState title="Review data unavailable" description="Document records are not connected to this workspace." /> : awaiting.length === 0 ? <EmptyState title="Nothing to review" /> : awaiting.map((doc) => (
              <Link key={doc.id} className="attention-row" href={`${rolePath}/documents/${doc.id}`}>
                <ClipboardList size={15} /><span>{doc.owner} · {doc.type}</span><ArrowRight size={14} />
              </Link>
            ))}
            <Link className="subtle-link attention-link" href={`${rolePath}/documents/review`}>Open review queue <ArrowRight size={14} /></Link>
          </section>
          <section className="data-card activity-card">
            <div className="data-card-toolbar"><h2>Upcoming expiries</h2><Link className="subtle-link" href={`${rolePath}/documents/expiry`}>View all <ArrowRight size={14} /></Link></div>
            {organizationId ? <EmptyState title="Expiry data unavailable" description="Document records are not connected to this workspace." /> : expiring.length === 0 ? <EmptyState title="No upcoming expiries" /> : expiring.slice(0, 4).map((doc) => (
              <Link key={doc.id} className="attention-row" href={`${rolePath}/documents/${doc.id}`}>
                <FileClock size={15} /><span>{doc.owner} · {doc.type}</span><span>{doc.expiry}</span>
              </Link>
            ))}
          </section>
        </div>
        {grid("Documents to review", ["Document", "Owner type", "Uploaded", "Expiry", "Status"], docRows(awaiting), undefined, Boolean(organizationId))}
      </>
    );
  } else if (page === "overview") {
    content = (
      <>
        <PageHeading
          title={admin ? "Platform overview" : role === "reviewer" ? "Reviewer dashboard" : "Company dashboard"}
          subtitle={
            admin
              ? "A high-level view of customer workspaces and platform activity."
              : role === "reviewer" ? "Review submitted evidence and follow upcoming document expiries." : "Keep subcontractor evidence, worker records and review decisions moving."
          }
        />
        <div className="metric-grid">
          {stats.map((metric) => (
            <Metric key={metric.label} {...metric} />
          ))}
        </div>
        <div className="overview-grid">
          <section className="data-card activity-card">
            <div className="data-card-toolbar">
              <h2>Recent activity</h2>
              <Link
                className="subtle-link"
                href={`${rolePath}/${admin ? "audit-logs" : "reports"}`}
              >
                View all <ArrowRight size={14} />
              </Link>
            </div>
            <div className="activity-list">
              {state.activities.length === 0 ? <EmptyState className="mt-3" /> : state.activities.slice(0, 4).map((item) => (
                <article key={item.id}>
                  <span className="activity-icon">
                    <Activity size={15} />
                  </span>
                  <div>
                    <strong>{item.label}</strong>
                    <p>{item.detail}</p>
                  </div>
                  <time>{item.date}</time>
                </article>
              ))}
            </div>
          </section>
          <section className="data-card attention-card">
            <div className="data-card-toolbar">
              <h2>{admin ? "Needs attention" : "Review next"}</h2>
              <span className="attention-count">{admin ? "—" : organizationId ? "—" : awaiting.length}</span>
            </div>
            {(admin ? [] : awaiting.map((doc) => `${doc.owner} · ${doc.type}`)).length === 0 ? <EmptyState className="mt-3" /> : (admin ? [] : awaiting.map((doc) => `${doc.owner} · ${doc.type}`)).map((line) => (
              <div className="attention-row" key={line}>
                <CircleAlert size={15} />
                <span>{line}</span>
                <ArrowRight size={14} />
              </div>
            ))}
            <Link
              className="subtle-link attention-link"
              href={`${rolePath}/${admin ? "subscriptions" : "documents/review"}`}
            >
              Open queue <ArrowRight size={14} />
            </Link>
          </section>
        </div>
        {!admin &&
          grid(
            "Documents to review",
            ["Document", "Owner type", "Uploaded", "Expiry", "Status"],
            docRows(awaiting),
          )}
        {admin && grid("Customer workspaces", ["Customer", "Plan", "Users", "Status"], orgRows)}
      </>
    );
  } else if (page === "subcontractors") {
    content = <SubcontractorsOverview basePath={rolePath} documentDataAvailable={!organizationId} recordsStatus={recordsStatus} onAdd={() => {setNotice(""); setDialog("subcontractor");}} onImport={organizationId ? () => {setImportType("subcontractors"); setDialog("import");} : undefined} onArchive={(id) => {setSelected(id); setDialog("archive-sub");}} />;
  } else if (page.startsWith("subcontractors/")) {
    const sub = state.subcontractors.find((item) => item.id === page.split("/")[1]);
    content = sub ? <SubcontractorDetail sub={sub} basePath={rolePath} documentDataAvailable={!organizationId} onArchive={() => {setSelected(sub.id); setDialog("archive-sub");}} onEdit={() => {setSelected(sub.id); setDialog("edit-subcontractor");}} onWorker={() => {setSelected(sub.id); setDialog("worker");}} onRequest={() => setDialog("request")} onTraining={() => setDialog("training")} /> : <NotFound title="Subcontractor not found" />;
  } else if (page === "workers") {
    content = <WorkersOverview basePath={rolePath} canAdd={role !== "reviewer"} recordsStatus={recordsStatus} documentDataAvailable={!organizationId} onAdd={() => { setNotice(""); setSelected(""); setDialog("worker"); }} onImport={organizationId ? () => {setImportType("workers"); setDialog("import");} : undefined} />;
  } else if (page.startsWith("workers/")) {
    const worker = state.workers.find((item) => item.id === page.split("/")[1]);
    content = worker ? <WorkerDetail worker={worker} basePath={rolePath} canEdit={role !== "reviewer"} documentDataAvailable={!organizationId} onAdd={() => {setSelected(""); setDialog("worker");}} /> : <NotFound title="Worker not found" />;
  } else if (page === "documents" || page === "documents/review") {
    content = <DocumentsOverview basePath={rolePath} review={page === "documents/review"} available={!organizationId} />;
  } else if (page === "documents/expiry") {
    const selectedDocs = page.endsWith("review")
      ? awaiting
      : page.endsWith("expiry")
        ? expiring
        : documents;
    const heading = page.endsWith("review")
      ? "Review queue"
      : page.endsWith("expiry")
        ? "Expiry"
        : "Documents";
    content = (
      <>
        <PageHeading
          title={heading}
          subtitle={
            page.endsWith("review")
              ? "Manually review uploads and record a clear decision."
              : page.endsWith("expiry")
                ? "Evidence with upcoming or passed expiry dates."
                : "Company and worker documents in one searchable register."
          }
          action={actionButton("Request document", "request")}
        />
        {grid(
          heading,
          ["Document", "Owner type", "Uploaded", "Expiry", "Status"],
          docRows(selectedDocs),
          undefined,
          Boolean(organizationId),
        )}
      </>
    );
  } else if (page.startsWith("documents/") && page.split("/").length === 2) {
    const doc = documents.find((item) => item.id === page.split("/")[1]);
    content = doc ? <DocumentDetail doc={doc} basePath={rolePath} onAccept={() => organizationId ? setNotice("Document review is not connected. No decision was saved.") : dispatch({type:"decide-document",id:doc.id,status:"Accepted"})} onReject={() => {setSelected(doc.id); setRejectReason(""); setDialog("reject");}} /> : organizationId ? <DocumentDetailUnavailable basePath={rolePath} /> : <NotFound title="Document not found" />;
  } else if (page === "requests") {
    content = <RequestsOverview basePath={rolePath} onNew={() => {setNotice(""); setDialog("request");}} />;
  } else if (page === "compliance") {
    content = <ChecklistOverview editable={role !== "reviewer"} organizationId={organizationId} onImport={organizationId ? () => {setImportType("requirements"); setDialog("import");} : undefined} />;
  } else if (page === "reports") {
    content = <ReportsOverview basePath={rolePath} />;
  } else if (page === "training") {
    content = (
      <>
        <PageHeading
          title="Arrange training"
          subtitle="Send a consent-based training enquiry to All Action Safety. This is not a booking system."
        />
        <form
          className="data-card stacked-form"
          onSubmit={(event) => {
            event.preventDefault();
            setNotice("Training enquiry previewed. No email was sent.");
          }}
        >
          <h2>Training enquiry</h2>
          <p>
            Complete the details to preview the enquiry flow. Consent is required before any real
            email integration.
          </p>
          <div className="form-grid">
            <Field label="Company">
              <Input required name="company" />
            </Field>
            <Field label="Contact name">
              <Input required name="contact" />
            </Field>
            <Field label="Email">
              <Input required name="email" type="email" />
            </Field>
            <Field label="Training course">
              <select required>
                <option value="">Select a course</option>
                <option>Safe Pass</option>
                <option>Manual Handling</option>
                <option>Working at Heights</option>
                <option>Other</option>
              </select>
            </Field>
            <Field label="Number of people">
              <Input required type="number" min="1" defaultValue="1" />
            </Field>
            <Field label="Preferred location">
              <Input placeholder="County or town" />
            </Field>
          </div>
          <label className="checkbox-field">
            <input type="checkbox" required /> I consent to sharing these details with All Action
            Safety for this enquiry.
          </label>
          <Button type="submit">
            <Send size={15} />
            Preview enquiry
          </Button>
        </form>
      </>
    );
  } else if (page === "team" && role === "contractor" && organizationId) {
    content = <TeamOverview organizationId={organizationId} />;
  } else if (page === "team" || page === "users") {
    content = (
      <>
        <PageHeading
          title={admin ? "Users & roles" : "Team"}
          subtitle={
            admin
              ? "Platform user roles and organization membership overview."
              : "Manage people in this company workspace."
          }
          action={!admin && !basePath ? actionButton("Invite team member", "invite") : undefined}
        />
        {admin ? (
          <div className="data-card">
            <h2>Role boundaries</h2>
            <p>
              Super Admin actions require server-side privileged authorization and audit logging. No
              impersonation or tenant access is available in this preview.
            </p>
            <div className="role-cards">
              <article>
                <ShieldCheck size={18} />
                <strong>Super Admin</strong>
                <span>Platform operations with restricted, audited access.</span>
              </article>
              <article>
                <Building2 size={18} />
                <strong>Company Admin</strong>
                <span>Manage one organization and its team.</span>
              </article>
              <article>
                <Users size={18} />
                <strong>Reviewer / Staff</strong>
                <span>Review and work within an approved organization.</span>
              </article>
            </div>
          </div>
        ) : (
          grid(
            basePath ? "Workspace team" : "Workspace team",
            ["Team member", "Role", "Status"],
            teamRows,
            basePath ? undefined : actionButton("Invite member", "invite"),
          )
        )}
      </>
    );
  } else if (page === "billing" && role === "contractor") {
    content = <WorkspaceBilling workspaceName={workspaceName} />;
  } else if (page === "billing" || page === "subscriptions") {
    content = admin ? (
      <>
        <PageHeading
          title="Subscriptions"
          subtitle="Subscription status overview. Billing actions are not connected."
        />
        {grid("Customer subscriptions", ["Customer", "Plan", "Users", "Status"], orgRows)}
        <div className="notice-panel">
          <CreditCardIcon /> No Stripe products, prices, payment or subscription records were
          created.
        </div>
      </>
    ) : (
      <>
        <PageHeading
          title="Billing"
          subtitle="Plan and subscription controls will connect to Stripe in a later module."
        />
        <div className="billing-current data-card">
          <span className="card-icon">
            <ShieldCheck size={18} />
          </span>
          <div>
            <span>Current display plan</span>
            <h2>—</h2>
            <p>No subscription is linked to this workspace.</p>
          </div>
          <span className="text-body-small text-[var(--muted)]">—</span>
        </div>
        <EmptyState
          className="mt-4"
          title="No plans configured"
          description="Plan pricing and subscription details will appear here when billing is connected."
        />
      </>
    );
  } else if (page === "profile") {
    content = <WorkspaceProfile userName={userName} userEmail={userEmail} workspaceName={workspaceName} role={role} />;
  } else if (page === "settings") {
    content = <WorkspaceSettings workspaceName={workspaceName} />;
  } else if (page === "notifications") {
    content = (
      <>
        <PageHeading title="Notifications" subtitle="Activity notices for this workspace." />
        <div className="notification-list">
          {state.notices.map((item) => (
            <article className={item.read ? "is-read" : ""} key={item.id}>
              <span className="activity-icon">
                <FileClock size={15} />
              </span>
              <div>
                <strong>{item.label}</strong>
                <p>{item.detail}</p>
              </div>
              {!item.read && (
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={() => organizationId ? setNotice("Notification updates are not connected. Nothing was changed.") : dispatch({ type: "mark-notice-read", id: item.id })}
                >
                  Mark read
                </Button>
              )}
            </article>
          ))}
          {state.notices.length === 0 && <EmptyState className="mt-3" />}
        </div>
      </>
    );
  } else if (page === "audit-logs" || page === "document-status") {
    content = (
      <>
        <PageHeading
          title={page === "audit-logs" ? "Audit logs" : "Document status"}
          subtitle={
            page === "audit-logs"
              ? "Illustrative platform events. Privileged actions must be audited server-side."
              : "Document state totals across customer records."
          }
        />
        {page === "audit-logs" ? (
          <div className="data-card audit-list">
            {state.activities.map((item) => (
              <div key={item.id}>
                <time>{item.date}</time>
                <strong>{item.label}</strong>
                <span>{item.detail}</span>
                <StatusBadge status="Active" />
              </div>
            ))}
            {state.activities.length === 0 && <EmptyState className="mt-3" />}
          </div>
        ) : (
          grid(
            "Document records",
            ["Document", "Owner type", "Uploaded", "Expiry", "Status"],
            docRows(documents),
          )
        )}
      </>
    );
  } else if (page === "customers" || page.startsWith("customers/")) {
    const id = page.split("/")[1];
    const org = state.organizations.find((item) => item.id === id);
    content =
      page === "customers" ? (
        <>
          <PageHeading
            title="Customers"
            subtitle="Platform customer workspaces. Tenant content remains isolated."
          />
          {grid("Customer organizations", ["Organization", "Plan", "Users", "Status"], orgRows)}
        </>
      ) : org ? (
        <>
          <PageHeading title={org.name} subtitle={`${org.plan} · ${org.users} users`} />
          <div className="detail-panel">
            <span className="card-icon">
              <Building2 size={18} />
            </span>
            <div>
              <h2>Organization summary</h2>
              <p>Admin contact: {org.admin}. Workspace data is isolated from other customers.</p>
            </div>
            <StatusBadge status={org.status} />
          </div>
          <Button
            variant="secondary"
            onClick={() =>
              setNotice(
                "Access to customer workspaces is restricted to audited server-side Super Admin operations.",
              )
            }
          >
            Request privileged access <ArrowRight size={14} />
          </Button>
        </>
      ) : (
        <NotFound title="Customer not found" />
      );
  } else if (page === "request" || page.startsWith("request/")) {
    content = (
      <>
        <PageHeading
          title="Request document"
          subtitle="Create a scoped upload request. Preview only; no link is sent."
          action={actionButton("Create preview request", "request")}
        />
        <div className="notice-panel">
          <CircleAlert size={17} /> Upload tokens, expiry and recipient scope are enforced by the
          future backend.
        </div>
      </>
    );
  } else {
    content = <NotFound title="This page is not in the preview" />;
  }

  return (
    <>
      {content}
      {notice && (
        <div className="inline-notice" role="status">
          <CheckCircle2 size={16} />
          <p>{notice}</p>
          <button aria-label="Dismiss notice" onClick={() => setNotice("")}>
            ×
          </button>
        </div>
      )}
      <Dialog open={Boolean(dialog)} onOpenChange={(open) => !open && setDialog("")}>
        <DialogContent className={referenceForm ? "max-h-[calc(100dvh-2rem)] max-w-[560px] overflow-y-auto p-0" : undefined}>
          <div className={referenceForm ? "border-b border-[var(--border)] px-5 py-4" : ""}>
          <DialogTitle className={referenceForm ? "text-card-title font-semibold" : undefined}>
            {dialog === "subcontractor"
              ? "Add subcontractor"
              : dialog === "edit-subcontractor"
                ? "Edit subcontractor"
              : dialog === "worker"
                ? "Add worker"
                : dialog === "invite"
                  ? "Invite team member"
                  : dialog === "reject"
                    ? "Request a replacement"
                    : dialog === "archive-sub"
                      ? "Archive subcontractor?"
                      : dialog === "archive-worker"
                        ? "Archive worker?"
                        : dialog === "training"
                          ? "Training enquiry"
                          : dialog === "import"
                            ? "Import workspace data"
                          : "Request a document"}
          </DialogTitle>
          <DialogDescription className={referenceForm ? "mt-1 text-body-small text-[var(--muted)]" : undefined}>
            {dialog === "subcontractor"
              ? "Create the company record first. Requirements and workers come next."
              : dialog === "edit-subcontractor"
                ? "Update the company record and contact details."
                : dialog === "worker"
                  ? "Link each worker to the correct subcontractor and keep their training separate from company insurance."
                  : dialog === "import"
                    ? "Use an ECOMPEE template to validate and explicitly confirm an import."
                    : "Preview only. Changes stay in this browser session and are not sent to a server."}
          </DialogDescription>
          </div>
          {dialog === "import" ? (
            organizationId ? <ImportWizard organizationId={organizationId} initialType={importType} onComplete={() => window.location.reload()} /> : <EmptyState title="Imports require a connected workspace" />
          ) : ["subcontractor", "edit-subcontractor", "worker", "invite", "training"].includes(dialog) ? (
            <form className={`dialog-form ${referenceForm ? "px-5 py-5" : ""}`} onSubmit={submitForm}>
              {(dialog === "subcontractor" || dialog === "edit-subcontractor") && (
                <>
                  <Field label="Company name">
                    <Input required name="name" placeholder="e.g. Halton Electrical Ltd" defaultValue={dialog === "edit-subcontractor" ? selectedSubcontractor?.name : undefined} />
                  </Field>
                  <div className="form-grid">
                    <Field label="Trade / activity">
                      <select required name="trade" defaultValue={dialog === "edit-subcontractor" ? selectedSubcontractor?.trade : "Electrical"}>
                        {selectedSubcontractor && !tradeOptions.includes(selectedSubcontractor.trade) && <option>{selectedSubcontractor.trade}</option>}
                        {tradeOptions.map((trade) => <option key={trade}>{trade}</option>)}
                      </select>
                    </Field>
                    <Field label="Primary contact">
                      <Input required name="contact" placeholder="Full name" defaultValue={dialog === "edit-subcontractor" ? selectedSubcontractor?.contact : undefined} />
                    </Field>
                  </div>
                  <div className="form-grid">
                    <Field label="Email">
                      <Input required type="email" name="email" placeholder="name@company.co.uk" defaultValue={dialog === "edit-subcontractor" ? selectedSubcontractor?.email : undefined} />
                    </Field>
                    <Field label="Phone">
                      <Input name="phone" type="tel" placeholder="+44 161 555 0000" defaultValue={dialog === "edit-subcontractor" ? selectedSubcontractor?.phone : undefined} />
                    </Field>
                  </div>
                  <Field label="Address">
                    <Input name="address" placeholder="Registered or site address" defaultValue={dialog === "edit-subcontractor" ? selectedSubcontractor?.address : undefined} />
                  </Field>
                  <Field label="Notes">
                    <textarea name="notes" rows={3} placeholder="Scope, package or anything the team should know" defaultValue={dialog === "edit-subcontractor" ? selectedSubcontractor?.notes : undefined} />
                  </Field>
                </>
              )}
              {!["subcontractor", "edit-subcontractor"].includes(dialog) && <Field label={dialog === "training" ? "Course" : "Name"}><Input required name="name" placeholder={dialog === "training" ? "Safe Pass" : "Full name"} /></Field>}
              {dialog === "worker" && (
                <>
                  <div className="form-grid">
                    <Field label="Trade">
                      <select required name="trade" defaultValue="Electrical">
                        {["Electrical", "Roofing", "Maintenance", "Scaffolding", "Groundworks", "Demolition"].map((trade) => <option key={trade}>{trade}</option>)}
                      </select>
                    </Field>
                    <Field label="Role">
                      <select name="role" defaultValue="Operative" required>
                        {workerRoles.map((role) => <option key={role}>{role}</option>)}
                      </select>
                    </Field>
                  </div>
                  <Field label="Subcontractor">
                    <select name="companyId" defaultValue={selected || ""} required>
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
              {dialog === "invite" && (
                <>
                  <Field label="Email">
                    <Input required type="email" name="email" />
                  </Field>
                  <Field label="Role">
                    <select name="role">
                      <option>Reviewer</option>
                      <option>Staff</option>
                      <option>Admin</option>
                    </select>
                  </Field>
                </>
              )}
              {dialog === "training" && (
                <>
                  <Field label="Contact email">
                    <Input required type="email" name="email" />
                  </Field>
                  <label className="checkbox-field">
                    <input required type="checkbox" /> I consent to sharing these details for an
                    enquiry.
                  </label>
                </>
              )}
              <div className={`dialog-actions ${referenceForm ? "border-t border-[var(--border)] pt-4" : ""}`}>
                <Button type="button" variant="secondary" onClick={() => setDialog("")}>
                  Cancel
                </Button>
                <Button type="submit">
                  {dialog === "subcontractor"
                    ? "Add subcontractor"
                    : dialog === "edit-subcontractor"
                      ? "Save changes"
                      : dialog === "worker"
                        ? "Add worker"
                        : dialog === "invite"
                          ? "Preview invitation"
                          : "Preview enquiry"}
                </Button>
              </div>
            </form>
          ) : dialog === "reject" ? (
            <div className="dialog-form">
              <Field label="Reason for replacement">
                <textarea
                  rows={4}
                  required
                  value={rejectReason}
                  onChange={(event) => setRejectReason(event.target.value)}
                  placeholder="Explain what needs to be updated"
                />
              </Field>
              <div className="dialog-actions">
                <Button
                  variant="destructive"
                  disabled={rejectReason.trim().length < 8}
                  onClick={() => {
                    if (organizationId) {
                      setNotice("Document review is not connected. No decision was saved.");
                    } else {
                      dispatch({
                        type: "decide-document",
                        id: selected,
                        status: "Rejected",
                        reason: rejectReason.trim(),
                      });
                    }
                    setDialog("");
                  }}
                >
                  Request replacement
                </Button>
                <Button variant="secondary" onClick={() => setDialog("")}>
                  Cancel
                </Button>
              </div>
            </div>
          ) : dialog === "archive-sub" || dialog === "archive-worker" ? (
            <div className="dialog-form">
              <p>
                This archives the record and removes it from active workspace lists. The record remains available in the archived view.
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
                      } catch (error) {
                        setNotice(error instanceof Error ? error.message : "Record could not be archived. Try again."); return;
                      }
                    }
                    dispatch({
                      type: dialog === "archive-sub" ? "archive-subcontractor" : "archive-worker",
                      id: selected,
                    });
                    setDialog("");
                  }}
                >
                  Archive record
                </Button>
                <Button variant="secondary" onClick={() => setDialog("")}>
                  Keep active
                </Button>
              </div>
            </div>
          ) : (
            <RequestWizard onClose={() => setDialog("")} onComplete={() => { setNotice("Request previewed. No link was generated or sent."); setDialog(""); }} />
          )}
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
function CreditCardIcon() {
  return (
    <span className="card-icon">
      <FileText size={17} />
    </span>
  );
}
