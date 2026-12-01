import "server-only";
import { apiError } from "@/backend/utils/api-response";

/** Fail closed until production rate limiting and the complete auth flow are verified. */
export function selfServiceUnavailable(): Response | null {
  return process.env.NODE_ENV === "production"
    ? apiError("SERVICE_UNAVAILABLE", "Account self-service is not available yet.", 503)
    : null;
}
