"use client";

import { createContext, useContext, useReducer, type ReactNode } from "react";
import {
  initialMockWorkspace,
  mockWorkspaceReducer,
  type MockWorkspaceState,
  type WorkspaceAction,
} from "./workspace-state";

type WorkspaceStateContextValue = {
  state: MockWorkspaceState;
  dispatch: (action: WorkspaceAction) => void;
};

const WorkspaceStateContext = createContext<WorkspaceStateContextValue | null>(null);

export function WorkspaceStateProvider({ children }: { children: ReactNode }) {
  const [state, dispatch] = useReducer(mockWorkspaceReducer, initialMockWorkspace);
  return (
    <WorkspaceStateContext.Provider value={{ state, dispatch }}>
      {children}
    </WorkspaceStateContext.Provider>
  );
}

export function useWorkspaceState() {
  const context = useContext(WorkspaceStateContext);
  if (!context) throw new Error("A workspace state provider is required.");
  return context;
}

export const useMockWorkspace = useWorkspaceState;

