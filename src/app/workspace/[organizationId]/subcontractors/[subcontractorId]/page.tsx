import { TenantDashboard } from "@/frontend/features/workspace/authenticated-dashboard";

export default async function DetailPage({ params }: { params: Promise<{ organizationId: string; subcontractorId: string }> }) {
  const { organizationId, subcontractorId } = await params;
  return <TenantDashboard organizationId={organizationId} path={["subcontractors", subcontractorId]} />;
}
