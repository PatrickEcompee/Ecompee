"use client";

import type { ReactNode } from "react";
import { WorkspaceShell } from "@/frontend/features/workspace/workspace-shell";
import { useWorkspaceState } from "@/frontend/features/workspace/workspace-state-provider";

export function PreviewWorkspaceShell({ role, path, children }: {
  role: "contractor" | "reviewer" | "admin";
  path: string[];
  children: ReactNode;
}) {
  const { state } = useWorkspaceState();
  return <WorkspaceShell role={role} path={path} documents={state.documents}>{children}</WorkspaceShell>;
}

