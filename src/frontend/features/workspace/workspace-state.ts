export type DocumentStatus =
  | "Missing"
  | "Requested"
  | "Awaiting Review"
  | "Accepted"
  | "Rejected"
  | "Expiring"
  | "Expired"
  | "Not Applicable";

export type MockSubcontractor = {
  id: string;
  name: string;
  trade: string;
  contact: string;
  email: string;
  phone?: string;
  address?: string;
  notes?: string;
  status: "Active" | "On Track" | "Action Needed" | "Review" | "Archived";
  workers: number;
};

export type MockWorker = {
  id: string;
  name: string;
  trade: string;
  role: string;
  companyId: string;
  company: string;
  status: "Active" | "Archived";
};

export type MockDocument = {
  id: string;
  name: string;
  owner: string;
  ownerType: "Company" | "Worker";
  type: string;
  uploaded: string;
  expiry: string;
  status: DocumentStatus;
  filename: string;
  reason?: string;
};

export type MockTeamMember = {
  id: string;
  name: string;
  email: string;
  role: "Admin" | "Reviewer" | "Staff";
  status: "Active" | "Invited";
};
export type MockOrganization = {
  id: string;
  name: string;
  admin: string;
  plan: string;
  users: number;
  status: "Active" | "Trial" | "Past due";
};

export type MockWorkspaceState = {
  subcontractors: MockSubcontractor[];
  workers: MockWorker[];
  documents: MockDocument[];
  team: MockTeamMember[];
  organizations: MockOrganization[];
  activities: { id: string; label: string; detail: string; date: string }[];
  notices: { id: string; label: string; detail: string; read: boolean }[];
};

export const initialMockWorkspace: MockWorkspaceState = {
  subcontractors: [],
  workers: [],
  documents: [],
  team: [],
  organizations: [],
  activities: [],
  notices: [],
};

export type WorkspaceAction =
  | { type: "load-subcontractors"; records: MockSubcontractor[] }
  | { type: "load-workers"; records: MockWorker[] }
  | { type: "add-subcontractor"; record: MockSubcontractor }
  | { type: "update-subcontractor"; id: string; record: Omit<MockSubcontractor, "id" | "workers" | "status"> }
  | { type: "archive-subcontractor"; id: string }
  | { type: "add-worker"; record: MockWorker }
  | { type: "archive-worker"; id: string }
  | { type: "add-team-member"; record: MockTeamMember }
  | { type: "decide-document"; id: string; status: "Accepted" | "Rejected"; reason?: string }
  | { type: "mark-notice-read"; id: string };

function addActivity(
  state: MockWorkspaceState,
  label: string,
  detail: string,
): MockWorkspaceState["activities"] {
  return [{ id: `act-${Date.now()}`, label, detail, date: "Just now" }, ...state.activities];
}

export function mockWorkspaceReducer(
  state: MockWorkspaceState,
  action: WorkspaceAction,
): MockWorkspaceState {
  switch (action.type) {
    case "load-subcontractors":
      return { ...state, subcontractors: action.records };
    case "load-workers":
      return { ...state, workers: action.records };
    case "add-subcontractor":
      return {
        ...state,
        subcontractors: [action.record, ...state.subcontractors],
        activities: addActivity(state, "Subcontractor added", action.record.name),
      };
    case "update-subcontractor": {
      const current = state.subcontractors.find((item) => item.id === action.id);
      if (!current) return state;

      return {
        ...state,
        subcontractors: state.subcontractors.map((item) =>
          item.id === action.id ? { ...item, ...action.record } : item,
        ),
        workers: state.workers.map((worker) =>
          worker.companyId === action.id ? { ...worker, company: action.record.name } : worker,
        ),
        documents: state.documents.map((document) =>
          document.ownerType === "Company" && document.owner === current.name
            ? { ...document, owner: action.record.name }
            : document,
        ),
        activities: addActivity(state, "Subcontractor updated", action.record.name),
      };
    }
    case "archive-subcontractor":
      return {
        ...state,
        subcontractors: state.subcontractors.map((item) =>
          item.id === action.id ? { ...item, status: "Archived" } : item,
        ),
        activities: addActivity(
          state,
          "Subcontractor archived",
          state.subcontractors.find((item) => item.id === action.id)?.name ?? "Subcontractor",
        ),
      };
    case "add-worker":
      return {
        ...state,
        workers: [action.record, ...state.workers],
        subcontractors: state.subcontractors.map((company) =>
          company.id === action.record.companyId
            ? { ...company, workers: company.workers + 1 }
            : company,
        ),
        activities: addActivity(state, "Worker added", action.record.name),
      };
    case "archive-worker":
      return {
        ...state,
        workers: state.workers.map((item) =>
          item.id === action.id ? { ...item, status: "Archived" } : item,
        ),
        activities: addActivity(
          state,
          "Worker archived",
          state.workers.find((item) => item.id === action.id)?.name ?? "Worker",
        ),
      };
    case "add-team-member":
      return {
        ...state,
        team: [action.record, ...state.team],
        activities: addActivity(state, "Team member invited", action.record.email),
      };
    case "decide-document": {
      const document = state.documents.find((item) => item.id === action.id);
      if (!document) return state;
      const label = action.status === "Accepted" ? "Document accepted" : "Replacement requested";
      const notices = [
        {
          id: `notice-${Date.now()}`,
          label,
          detail: `${document.owner} · ${document.type}`,
          read: false,
        },
        ...state.notices,
      ];
      return {
        ...state,
        documents: state.documents.map((item) =>
          item.id === action.id ? { ...item, status: action.status, reason: action.reason } : item,
        ),
        notices,
        activities: addActivity(state, label, `${document.owner} · ${document.type}`),
      };
    }
    case "mark-notice-read":
      return {
        ...state,
        notices: state.notices.map((notice) =>
          notice.id === action.id ? { ...notice, read: true } : notice,
        ),
      };
  }
}

export function documentTone(status: DocumentStatus): "neutral" | "success" | "warning" | "danger" {
  if (status === "Accepted") return "success";
  if (status === "Awaiting Review" || status === "Expiring" || status === "Requested")
    return "warning";
  if (status === "Rejected" || status === "Expired" || status === "Missing") return "danger";
  return "neutral";
}
