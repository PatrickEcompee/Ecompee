import "server-only";

import { requireSession } from "@/backend/auth/session";
import { apiError } from "@/backend/utils/api-response";

export type PlatformAccessResult =
  | { allowed: true; userId: string }
  | { allowed: false; reason: "unauthenticated" | "forbidden" | "unavailable" };

export async function authorizePlatformSuperAdmin(): Promise<PlatformAccessResult> {
  let auth: Awaited<ReturnType<typeof requireSession>>;
  try {
    auth = await requireSession();
  } catch {
    return { allowed: false, reason: "unavailable" };
  }
  if (!auth.authenticated) return { allowed: false, reason: "unauthenticated" };
  if (auth.user.platformRole !== "platform_super_admin")
    return { allowed: false, reason: "forbidden" };
  return { allowed: true, userId: auth.user.id };
}

export function platformAccessErrorResponse(
  result: Extract<PlatformAccessResult, { allowed: false }>,
): Response {
  if (result.reason === "unauthenticated")
    return apiError("UNAUTHENTICATED", "Authentication is required.", 401);
  if (result.reason === "unavailable")
    return apiError("SERVICE_UNAVAILABLE", "Authorization is temporarily unavailable.", 503);
  return apiError("FORBIDDEN", "Only a Super Admin can use platform administration.", 403);
}
