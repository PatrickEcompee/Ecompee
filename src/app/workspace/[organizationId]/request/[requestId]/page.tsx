import { TenantDashboard } from "@/frontend/features/workspace/authenticated-dashboard";

export default async function Page({
  params,
}: {
  params: Promise<{ organizationId: string; requestId: string }>;
}) {
  const { organizationId, requestId } = await params;
  return <TenantDashboard organizationId={organizationId} path={["request", requestId]} />;
}
