import { z } from "zod";
import { acceptInvitation } from "@/backend/auth/invitations";
import { apiError, apiSuccess } from "@/backend/utils/api-response";
import { selfServiceUnavailable } from "@/backend/auth/self-service-availability";
export const runtime = "nodejs";
const schema = z.object({
  token: z.string().regex(/^[A-Za-z0-9_-]{43}$/),
  name: z.string().max(120).default(""),
  password: z.string().max(128).default(""),
});
export async function POST(request: Request) {
  const unavailable = selfServiceUnavailable();
  if (unavailable) return unavailable;
  let input: unknown;
  try {
    input = await request.json();
  } catch {
    return apiError("VALIDATION_ERROR", "Invalid request.", 400);
  }
  const parsed = schema.safeParse(input);
  if (!parsed.success)
    return apiError("VALIDATION_ERROR", "Check your name, password and invitation link.", 400);
  try {
    if (!(await acceptInvitation(parsed.data.token, parsed.data.name, parsed.data.password)))
      return apiError(
        "FORBIDDEN",
        "Invitation is invalid or expired. Existing users must sign in with the invited account first.",
        403,
      );
    return apiSuccess({
      message: "Invitation accepted. You can sign in and choose your workspace.",
    });
  } catch (error) {
    const errorName = error instanceof Error ? error.name : "UnknownError";
    const errorCode =
      typeof error === "object" &&
      error !== null &&
      "code" in error &&
      typeof error.code === "number"
        ? error.code
        : undefined;
    const errorCodeName =
      typeof error === "object" &&
      error !== null &&
      "codeName" in error &&
      typeof error.codeName === "string"
        ? error.codeName
        : undefined;
    console.error("[auth] Invitation acceptance failed.", {
      errorName,
      ...(errorCode !== undefined ? { errorCode } : {}),
      ...(errorCodeName !== undefined ? { errorCodeName } : {}),
    });
    return apiError(
      "SERVICE_UNAVAILABLE",
      "Invitation could not be accepted. Please try again later.",
      503,
    );
  }
}
