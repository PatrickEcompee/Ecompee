import { TenantDashboard } from "@/frontend/features/workspace/authenticated-dashboard";

export default async function OrganizationWorkspacePage({ params }: { params: Promise<{ organizationId: string }> }) {
  const { organizationId } = await params;
  return <TenantDashboard organizationId={organizationId} path={[]} />;
}
