import { TenantDashboard } from "@/frontend/features/workspace/authenticated-dashboard";

export default async function Page({
  params,
}: {
  params: Promise<{ organizationId: string; workerId: string }>;
}) {
  const { organizationId, workerId } = await params;
  return <TenantDashboard organizationId={organizationId} path={["workers", workerId]} />;
}
