import { resolve } from "node:path";
import { config as loadDotEnv } from "dotenv";
import mongoose from "mongoose";
import { connectDatabase } from "../src/backend/database/mongoose";
import { PreAuthChallenge } from "../src/backend/auth/models/pre-auth-challenge";
import { AuthRateLimit } from "../src/backend/auth/models/auth-rate-limit";
import { SecurityAuditEvent } from "../src/backend/modules/security/models/security-audit-event";

loadDotEnv({ path: resolve(process.cwd(), ".env.local") });

async function main() {
  try {
    await connectDatabase();
    await Promise.all([
      PreAuthChallenge.createIndexes(),
      AuthRateLimit.createIndexes(),
      SecurityAuditEvent.createIndexes(),
    ]);
    console.log("MFA challenge, rate-limit, and security-audit indexes are provisioned.");
  } finally {
    await mongoose.disconnect();
  }
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : "MFA index provisioning failed.");
  process.exitCode = 1;
});
