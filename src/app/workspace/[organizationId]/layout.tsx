import type { ReactNode } from "react";
import { MockWorkspaceProvider } from "@/frontend/features/workspace/mock-workspace-provider";

export default async function WorkspaceLayout({
  children,
  params,
}: {
  children: ReactNode;
  params: Promise<{ organizationId: string }>;
}) {
  const { organizationId } = await params;
  return <MockWorkspaceProvider key={organizationId}>{children}</MockWorkspaceProvider>;
}
