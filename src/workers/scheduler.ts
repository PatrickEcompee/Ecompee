import "dotenv/config";
import type { ScheduledTask } from "node-cron";
import { parseServerEnv } from "../shared/validations/env-schema";
import { log } from "./logger";

const result = parseServerEnv(process.env);
if (!result.success) throw new Error("Worker environment configuration is invalid.");
const env = result.data;
const scheduledTasks: ScheduledTask[] = [];

if (env.WORKER_ENABLED !== "true") {
  log("info", "worker.disabled");
} else {
  log("info", "worker.started", { timezone: env.WORKER_TIMEZONE });
  // Reminder and email workflows are deliberately not scheduled in the foundation.
}

function shutdown(signal: string): void {
  for (const task of scheduledTasks) task.stop();
  log("info", "worker.stopped", { signal });
  process.exit(0);
}

process.once("SIGINT", () => shutdown("SIGINT"));
process.once("SIGTERM", () => shutdown("SIGTERM"));
