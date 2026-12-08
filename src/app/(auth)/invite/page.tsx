import { getInvitationDetails } from "@/backend/auth/invitations";
import { AcceptInvitation } from "@/frontend/features/auth/accept-invitation";

export default async function InvitationPage({
  searchParams,
}: {
  searchParams: Promise<{ token?: string | string[] }>;
}) {
  const { token } = await searchParams;
  const value = typeof token === "string" ? token : "";
  return <AcceptInvitation token={value} invitation={await getInvitationDetails(value)} />;
}
