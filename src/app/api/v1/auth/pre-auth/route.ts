import { connectDatabase } from "@/backend/database/mongoose";
import { preAuthRepository } from "@/backend/auth/pre-auth-repository";
import { createPreAuthService } from "@/backend/auth/pre-auth";
import { verifyPassword } from "@/backend/security/passwords";
import { apiError, apiSuccess } from "@/backend/utils/api-response";

export const runtime = "nodejs";

export async function POST(request: Request) {
  let input: unknown;
  try {
    input = await request.json();
  } catch {
    return apiError("VALIDATION_ERROR", "Invalid request.", 400);
  }

  try {
    await connectDatabase();
    const service = createPreAuthService(preAuthRepository, { verifyPassword });
    const result = await service.beginLogin(input);
    if (!result.ok) {
      return apiError("UNAUTHENTICATED", "Unable to sign in. Check your email and password.", 401);
    }
    return apiSuccess({
      challengeToken: result.challengeToken,
      mfaRequired: result.mfaRequired,
      enrollmentRequired: result.enrollmentRequired,
    });
  } catch {
    return apiError("SERVICE_UNAVAILABLE", "Sign-in is temporarily unavailable.", 503);
  }
}
