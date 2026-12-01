import { TenantDashboard } from "@/frontend/features/workspace/authenticated-dashboard";

export default async function DetailPage({ params }: { params: Promise<{ organizationId: string; documentId: string }> }) {
  const { organizationId, documentId } = await params;
  return <TenantDashboard organizationId={organizationId} path={["documents", documentId]} />;
}
