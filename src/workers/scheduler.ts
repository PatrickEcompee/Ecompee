import { config } from "dotenv";
import cron, { type ScheduledTask } from "node-cron";
import { connectDatabase } from "../backend/database/mongoose";
import { runExpiryReminders } from "../backend/modules/reminders/service";
import { parseServerEnv } from "../shared/validations/env-schema";
import { log } from "./logger";

config({ path: [".env.local", ".env"], quiet: true });

const result = parseServerEnv(process.env);
if (!result.success) throw new Error("Worker environment configuration is invalid.");
const env = result.data;
const scheduledTasks: ScheduledTask[] = [];
const args = process.argv.slice(2);
const runOnce = args.includes("--once");
const dateArgument = args.find((value) => value.startsWith("--date="))?.slice(7);

function runDate(): Date {
  if (!dateArgument) return new Date();
  if (env.NODE_ENV === "production" || !/^\d{4}-\d{2}-\d{2}$/.test(dateArgument)) {
    throw new Error("A controlled --date is only allowed outside production, as YYYY-MM-DD.");
  }
  return new Date(`${dateArgument}T12:00:00Z`);
}

let running = false;

async function expiryReminderJob(): Promise<void> {
  if (running) return;
  running = true;
  try {
    await connectDatabase();
    const summary = await runExpiryReminders({
      now: runDate(),
      timeZone: env.WORKER_TIMEZONE,
      appUrl: env.APP_URL,
    });
    log(summary.failed ? "error" : "info", "reminders.run", summary);
  } catch (error) {
    log("error", "reminders.run_failed", {
      reason: error instanceof Error ? error.name : "unknown",
    });
  } finally {
    running = false;
  }
}

function shutdown(signal: string): void {
  for (const task of scheduledTasks) task.stop();
  log("info", "worker.stopped", { signal });
  process.exit(0);
}

if (runOnce) {
  void expiryReminderJob().then(() => process.exit(0));
} else if (env.WORKER_ENABLED !== "true") {
  log("info", "worker.disabled");
} else {
  log("info", "worker.started", { timezone: env.WORKER_TIMEZONE });
  scheduledTasks.push(
    cron.schedule("0 * * * *", expiryReminderJob, { timezone: env.WORKER_TIMEZONE }),
  );
  void expiryReminderJob();
}

process.once("SIGINT", () => shutdown("SIGINT"));
process.once("SIGTERM", () => shutdown("SIGTERM"));
