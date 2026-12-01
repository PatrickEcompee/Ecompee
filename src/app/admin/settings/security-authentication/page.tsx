import { PlatformDashboard } from "@/frontend/features/workspace/authenticated-dashboard";

export default function Page() {
  return <PlatformDashboard path={["settings", "security-authentication"]} />;
}
