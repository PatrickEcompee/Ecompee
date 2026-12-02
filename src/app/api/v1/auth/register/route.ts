import { cookies } from "next/headers";
import {
  beginRegistration,
  VERIFICATION_COOKIE,
  VERIFICATION_SESSION_SECONDS,
  VerificationEmailError,
} from "@/backend/auth/registration";
import { apiError, apiSuccess } from "@/backend/utils/api-response";
import { registrationSchema } from "@/shared/validations/auth";
import { selfServiceUnavailable } from "@/backend/auth/self-service-availability";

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
  if (!registrationSchema.safeParse(input).success)
    return apiError("VALIDATION_ERROR", "Please check your details and password.", 400);
  try {
    const token = await beginRegistration(input);
    if (!token)
      return apiError(
        "VALIDATION_ERROR",
        "Unable to start registration. Please sign in or try another email.",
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
    if (error instanceof VerificationEmailError)
      return apiError(
        "SERVICE_UNAVAILABLE",
        "We couldn't send your verification email. Please try again later.",
        503,
      );
    return apiError(
      "SERVICE_UNAVAILABLE",
      "Registration is temporarily unavailable. Please try again later.",
      503,
    );
  }
}
