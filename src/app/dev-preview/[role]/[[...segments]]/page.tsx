import { notFound } from "next/navigation";
import { PreviewWorkspaceShell } from "@/frontend/preview/preview-workspace-shell";
import { WorkspaceScreen } from "@/frontend/features/workspace/workspace-screen";

type Role = "contractor" | "reviewer" | "admin";
const roles: Role[] = ["contractor", "reviewer", "admin"];

export default async function PreviewRolePage({
  params,
}: {
  params: Promise<{ role: string; segments?: string[] }>;
}) {
  if (process.env.NODE_ENV === "production") notFound();
  const { role, segments } = await params;
  if (!roles.includes(role as Role)) notFound();
  const selectedRole = role as Role;
  const path = segments ?? [];
  return (
    <PreviewWorkspaceShell role={selectedRole} path={path}>
      <WorkspaceScreen role={selectedRole} path={path} />
    </PreviewWorkspaceShell>
  );
}
