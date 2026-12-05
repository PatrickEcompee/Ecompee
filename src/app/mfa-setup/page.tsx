import { redirect } from "next/navigation";
import { requireSession } from "@/backend/auth/session";
import { getMyMfaStatus, UserMfaServiceError } from "@/backend/modules/users/service";
import { MfaSettings } from "@/frontend/features/account/mfa-settings";
import { pageRoutes } from "@/shared/routes/pages";

export default async function MfaSetupPage() {
  const session = await requireSession({ allowMfaSetup: true });
  if (!session.authenticated) redirect(pageRoutes.login);
  try {
    await getMyMfaStatus();
  } catch (error) {
    if (error instanceof UserMfaServiceError && error.reason === "forbidden")
      redirect(pageRoutes.workspace);
    if (error instanceof UserMfaServiceError && error.reason === "unauthenticated")
      redirect(pageRoutes.login);
    throw error;
  }
  return (
    <main className="mx-auto grid min-h-[100svh] w-full max-w-2xl content-center gap-5 px-5 py-12">
      <div>
        <p className="eyebrow">ACCOUNT SECURITY</p>
        <h1 className="text-page-title mt-2 font-semibold">Set up your authenticator</h1>
        <p className="text-body-small mt-2 text-[var(--muted)]">
          Complete enrollment before returning to your workspace.
        </p>
      </div>
      <MfaSettings forcedSetup />
    </main>
  );
}
