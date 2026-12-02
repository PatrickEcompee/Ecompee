import { cookies } from "next/headers";
import {
  resendVerificationForSession,
  VERIFICATION_COOKIE,
  VERIFICATION_SESSION_SECONDS,
  VerificationEmailError,
  VerificationResendLimitError,
} from "@/backend/auth/registration";
import { selfServiceUnavailable } from "@/backend/auth/self-service-availability";
import { apiError, apiSuccess } from "@/backend/utils/api-response";

export const runtime = "nodejs";

export async function POST() {
  const unavailable = selfServiceUnavailable();
  if (unavailable) return unavailable;
  const cookieStore = await cookies();
  const session = cookieStore.get(VERIFICATION_COOKIE)?.value;
  if (!session)
    return apiError(
      "VALIDATION_ERROR",
      "Your verification session has expired. Sign in to request a new code.",
      400,
    );
  try {
    const token = await resendVerificationForSession(session);
    if (!token)
      return apiError(
        "VALIDATION_ERROR",
        "Your verification session has expired. Sign in to request a new code.",
        400,
      );
    cookieStore.set(VERIFICATION_COOKIE, token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
      maxAge: VERIFICATION_SESSION_SECONDS,
    });
    return apiSuccess({ message: "A new verification email has been sent." });
  } catch (error) {
    if (error instanceof VerificationResendLimitError) {
      const seconds = error.retryAfterSeconds;
      const wait = seconds > 60 ? `${Math.ceil(seconds / 60)} minute(s)` : `${seconds} second(s)`;
      return Response.json(
        {
          success: false,
          error: {
            code: "RATE_LIMITED",
            message: `Please wait ${wait} before requesting another verification code.`,
            retryAfterSeconds: seconds,
          },
        },
        { status: 429 },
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
      "Verification is temporarily unavailable. Please try again later.",
      503,
    );
  }
}
