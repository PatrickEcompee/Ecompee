import { PlatformDashboard } from "@/frontend/features/workspace/authenticated-dashboard";

export default async function CustomerPage({
  params,
}: {
  params: Promise<{ customerId: string }>;
}) {
  const { customerId } = await params;
  return <PlatformDashboard path={["customers", customerId]} />;
}
