import { z } from "zod";
import { cookies } from "next/headers";
import {
  RegistrationProvisioningError,
  verifyRegistration,
  VERIFICATION_COOKIE,
  VERIFICATION_LOGIN_COOKIE,
} from "@/backend/auth/registration";
import { apiError, apiSuccess } from "@/backend/utils/api-response";
import { selfServiceUnavailable } from "@/backend/auth/self-service-availability";

export const runtime = "nodejs";
const schema = z.object({ code: z.string().regex(/^\d{6}$/) });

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
    return apiError("VALIDATION_ERROR", "Enter the six-digit verification code.", 400);
  try {
    const cookieStore = await cookies();
    const token = cookieStore.get(VERIFICATION_COOKIE)?.value;
    if (!token)
      return apiError(
        "VALIDATION_ERROR",
        "Your verification session has expired. Sign in to request a new code.",
        400,
      );
    const result = await verifyRegistration(token, parsed.data.code);
    if (result.status !== "verified") {
      const messages = {
        session_expired: "Your verification session has expired. Sign in to request a new code.",
        code_expired: "This code has expired. Request a new code and try again.",
        attempt_limit: "Too many incorrect attempts. Request a new code and try again.",
        incorrect_code: "This code doesn't match. Check the latest email and try again.",
      };
      return apiError("VALIDATION_ERROR", messages[result.status], 400);
    }
    cookieStore.delete(VERIFICATION_COOKIE);
    cookieStore.set(VERIFICATION_LOGIN_COOKIE, result.loginToken, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
      maxAge: 60,
    });
    return apiSuccess({ message: "Your email has been verified." });
  } catch (error) {
    const errorName = error instanceof Error ? error.name : "UnknownError";
    const errorCode =
      typeof error === "object" &&
      error !== null &&
      "code" in error &&
      typeof error.code === "number"
        ? error.code
        : undefined;
    console.error("[auth] Registration verification failed.", {
      errorName,
      ...(errorCode !== undefined ? { errorCode } : {}),
      ...(error instanceof RegistrationProvisioningError ? { reason: error.reason } : {}),
    });
    return apiError(
      "SERVICE_UNAVAILABLE",
      "We couldn't complete verification. Please retry with the same code; if it has expired, request a new one.",
      503,
    );
  }
}
