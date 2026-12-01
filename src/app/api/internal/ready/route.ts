import "server-only";

import { timingSafeEqual } from "node:crypto";
import { getServerEnv } from "@/config/env";
import { connectDatabase } from "@/backend/database/mongoose";
import { apiError, apiSuccess } from "@/backend/utils/api-response";

function matchesToken(expected: string, supplied: string | null): boolean {
  if (!supplied) return false;
  const left = Buffer.from(expected);
  const right = Buffer.from(supplied);
  return left.length === right.length && timingSafeEqual(left, right);
}

export async function GET(request: Request): Promise<Response> {
  const env = getServerEnv();
  const expectedToken = env.INTERNAL_HEALTH_TOKEN;
  const suppliedToken = request.headers.get("authorization")?.replace(/^Bearer\s+/i, "") ?? null;
  if (!expectedToken || !matchesToken(expectedToken, suppliedToken)) {
    return apiError("FORBIDDEN", "Readiness check is unavailable.", 404);
  }

  try {
    const mongoose = await connectDatabase();
    await mongoose.connection.db?.admin().ping();
    return apiSuccess({ status: "ready", checks: { database: "ok" } });
  } catch {
    return apiError("SERVICE_UNAVAILABLE", "A required service is unavailable.", 503);
  }
}
