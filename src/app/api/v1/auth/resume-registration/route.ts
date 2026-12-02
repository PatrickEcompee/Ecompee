import { cookies } from "next/headers";
import {
  resumePendingRegistration,
  VERIFICATION_COOKIE,
  VERIFICATION_SESSION_SECONDS,
  VerificationEmailError,
  VerificationResendLimitError,
} from "@/backend/auth/registration";
import { selfServiceUnavailable } from "@/backend/auth/self-service-availability";
import { apiError, apiSuccess } from "@/backend/utils/api-response";

export const runtime = "nodejs";

export async function POST(request: Request) {
  const unavailable = selfServiceUnavailable();
  if (unavailable) return unavailable;
  let input: unknown;
  try {
    input = await request.json();
  } catch {
    return apiError("VALIDATION_ERROR", "Invalid request.", 400);
  }
  try {
    const token = await resumePendingRegistration(input);
    if (!token)
      return apiError(
        "VALIDATION_ERROR",
        "Unable to sign in. Check your email and password. If your registration is unverified, it may have expired or reached its attempt limit.",
        400,
      );
    (await cookies()).set(VERIFICATION_COOKIE, token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
      maxAge: VERIFICATION_SESSION_SECONDS,
    });
    return apiSuccess({ message: "Verification email sent. Please check your inbox." });
  } catch (error) {
    if (error instanceof VerificationResendLimitError) {
      const seconds = error.retryAfterSeconds;
      const wait = seconds > 60 ? `${Math.ceil(seconds / 60)} minute(s)` : `${seconds} second(s)`;
      return apiError(
        "RATE_LIMITED",
        `Please wait ${wait} before requesting another verification code.`,
        429,
      );
    }
    if (error instanceof VerificationEmailError)
      return apiError(
        "SERVICE_UNAVAILABLE",
        "We couldn't send your verification email. Please try again later.",
        503,
      );
    return apiError(
      "SERVICE_UNAVAILABLE",
      "Sign-in is temporarily unavailable. Please try again later.",
      503,
    );
  }
}
