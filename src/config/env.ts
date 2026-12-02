import "server-only";

import { parseServerEnv, serverEnvSchema, type ServerEnv } from "@/shared/validations/env-schema";

export { parseServerEnv, type ServerEnv } from "@/shared/validations/env-schema";

const databaseEnvSchema = serverEnvSchema.pick({
  NODE_ENV: true,
  MONGODB_URI: true,
  MONGODB_TLS: true,
});

export function getDatabaseEnv() {
  const result = databaseEnvSchema.safeParse(process.env);
  if (!result.success) {
    throw new Error("Invalid database environment configuration.");
  }
  return result.data;
}

export function getServerEnv(): ServerEnv {
  const result = parseServerEnv(process.env);
  if (!result.success) {
    const issues = result.error.issues.map((issue) => `${issue.path.join(".")}: ${issue.message}`);
    throw new Error(`Invalid server environment configuration: ${issues.join("; ")}`);
  }
  return result.data;
}
