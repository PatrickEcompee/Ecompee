import { redirect } from "next/navigation";
import type { ReactNode } from "react";
import { listCurrentPortals } from "@/backend/modules/portal/service";
import { WorkspaceShell } from "@/frontend/features/workspace/workspace-shell";
import { pageRoutes } from "@/shared/routes/pages";

export default async function PortalLayout({ children }: { children: ReactNode }) {
  const result = await listCurrentPortals();
  if (!result.authenticated) redirect(pageRoutes.login);
  if (result.portals.length === 0) redirect(pageRoutes.workspace);
  return (
    <WorkspaceShell
      role="subcontractor"
      basePath={pageRoutes.portal}
      workspaceName={result.portals.map((portal) => portal.organizationName).join(", ")}
      userName={result.userName}
    >
      {children}
    </WorkspaceShell>
  );
}
