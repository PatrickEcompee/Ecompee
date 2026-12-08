"use client";

import { createContext, useContext, useReducer, type ReactNode } from "react";
import {
  initialWorkspaceState,
  workspaceReducer,
  type WorkspaceState,
  type WorkspaceAction,
} from "./workspace-state";

type WorkspaceStateContextValue = {
  state: WorkspaceState;
  dispatch: (action: WorkspaceAction) => void;
};

const WorkspaceStateContext = createContext<WorkspaceStateContextValue | null>(null);

export function WorkspaceStateProvider({
  children,
  initialState = initialWorkspaceState,
}: {
  children: ReactNode;
  initialState?: WorkspaceState;
}) {
  const [state, dispatch] = useReducer(workspaceReducer, initialState);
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
