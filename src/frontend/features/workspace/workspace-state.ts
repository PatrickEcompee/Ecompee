import { industryOptions, type IndustryOption } from "@/shared/validations/industry";

export type WorkspaceSubcontractor = {
  id: string;
  name: string;
  industry: string;
  contact: string;
  email: string;
  phone?: string;
  address?: string;
  notes?: string;
  status: "Active" | "Archived";
  workers: number;
};

export type WorkspaceWorker = {
  id: string;
  name: string;
  industry: string;
  role: string;
  companyId: string;
  company: string;
  status: "Active" | "Archived";
};

export type WorkspaceState = {
  subcontractors: WorkspaceSubcontractor[];
  workers: WorkspaceWorker[];
  industries: IndustryOption[];
};

export const initialWorkspaceState: WorkspaceState = {
  subcontractors: [],
  workers: [],
  industries: [...industryOptions],
};

export type WorkspaceAction =
  | { type: "load-subcontractors"; records: WorkspaceSubcontractor[] }
  | { type: "load-workers"; records: WorkspaceWorker[] }
  | { type: "load-industries"; records: IndustryOption[] }
  | { type: "upsert-industry"; record: IndustryOption }
  | { type: "add-subcontractor"; record: WorkspaceSubcontractor }
  | {
      type: "update-subcontractor";
      id: string;
      record: Omit<WorkspaceSubcontractor, "id" | "workers" | "status">;
    }
  | { type: "archive-subcontractor"; id: string }
  | { type: "add-worker"; record: WorkspaceWorker }
  | { type: "update-worker"; id: string; record: WorkspaceWorker }
  | { type: "archive-worker"; id: string };

export function workspaceReducer(state: WorkspaceState, action: WorkspaceAction): WorkspaceState {
  switch (action.type) {
    case "load-subcontractors":
      return { ...state, subcontractors: action.records };
    case "load-workers":
      return { ...state, workers: action.records };
    case "load-industries":
      return { ...state, industries: action.records };
    case "upsert-industry":
      return {
        ...state,
        industries: state.industries.some((item) => item.id === action.record.id)
          ? state.industries.map((item) => item.id === action.record.id ? action.record : item)
          : [...state.industries, action.record],
      };
    case "add-subcontractor":
      return { ...state, subcontractors: [action.record, ...state.subcontractors] };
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
      };
    }
    case "archive-subcontractor":
      return {
        ...state,
        subcontractors: state.subcontractors.map((item) =>
          item.id === action.id ? { ...item, status: "Archived", workers: 0 } : item,
        ),
        workers: state.workers.map((worker) =>
          worker.companyId === action.id ? { ...worker, status: "Archived" } : worker,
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
      };
    case "update-worker": {
      const current = state.workers.find((item) => item.id === action.id);
      if (!current) return state;
      const subcontractors =
        current.companyId === action.record.companyId
          ? state.subcontractors
          : state.subcontractors.map((company) => {
              if (company.id === current.companyId && current.status === "Active")
                return { ...company, workers: Math.max(0, company.workers - 1) };
              if (company.id === action.record.companyId && action.record.status === "Active")
                return { ...company, workers: company.workers + 1 };
              return company;
            });
      return {
        ...state,
        subcontractors,
        workers: state.workers.map((item) => (item.id === action.id ? action.record : item)),
      };
    }
    case "archive-worker":
      return {
        ...state,
        workers: state.workers.map((item) =>
          item.id === action.id ? { ...item, status: "Archived" } : item,
        ),
        subcontractors: state.subcontractors.map((company) => {
          const worker = state.workers.find((item) => item.id === action.id);
          return worker?.companyId === company.id && worker.status === "Active"
            ? { ...company, workers: Math.max(0, company.workers - 1) }
            : company;
        }),
      };
  }
}
