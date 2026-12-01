"use client";

import { createContext, useContext, useReducer, type ReactNode } from "react";
import {
  initialMockWorkspace,
  mockWorkspaceReducer,
  type MockWorkspaceState,
  type WorkspaceAction,
} from "./mock-data";

type MockWorkspaceContextValue = {
  state: MockWorkspaceState;
  dispatch: (action: WorkspaceAction) => void;
};
const MockWorkspaceContext = createContext<MockWorkspaceContextValue | null>(null);

export function MockWorkspaceProvider({ children }: { children: ReactNode }) {
  const [state, dispatch] = useReducer(mockWorkspaceReducer, initialMockWorkspace);
  return (
    <MockWorkspaceContext.Provider value={{ state, dispatch }}>
      {children}
    </MockWorkspaceContext.Provider>
  );
}

export function useMockWorkspace() {
  const context = useContext(MockWorkspaceContext);
  if (!context) throw new Error("MockWorkspaceProvider is required for preview workspace pages.");
  return context;
}
