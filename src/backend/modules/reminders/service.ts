import "server-only";

import { sendTransactionalEmail } from "@/backend/integrations/email/mailer";
import { createExpiryReminderEmailTemplate } from "@/backend/integrations/email/transactional-templates";
import { getReminderStages } from "@/backend/modules/platform-settings/rules";
import * as repository from "./repository";
import {
  dateInTimezone,
  daysUntil,
  dueReminderStage,
  reminderPolicy,
  reminderWindow,
} from "./schedule";

export type ReminderRunSummary = {
  today: string;
  scheduled: number;
  sent: number;
  failed: number;
  cancelled: number;
};

const maxSendsPerRun = 500;

const slotKey = (document: {
  organizationId: unknown;
  subcontractorId: unknown;
  workerId?: unknown;
  requirementId: unknown;
}) =>
  [
    document.organizationId,
    document.subcontractorId,
    document.workerId ?? "company",
    document.requirementId,
  ]
    .map(String)
    .join(":");

async function scheduleDueReminders(today: string, now: Date) {
  const stages = await getReminderStages();
  const window = reminderWindow(today, stages);
  const candidates = await repository.findAcceptedDocumentsExpiringBetween(window.from, window.to);
  if (!candidates.length) return 0;
  const superseded = new Set(
    (await repository.findNewerAcceptedDocuments(candidates)).map((document) => slotKey(document)),
  );
  const due = candidates.flatMap((document) => {
    if (superseded.has(slotKey(document)) || !document.expiryDate) return [];
    const stage = dueReminderStage(daysUntil(document.expiryDate, today), stages);
    return stage === null ? [] : [{ document, stage }];
  });
  if (!due.length) return 0;
  const organizationIds = [...new Set(due.map(({ document }) => String(document.organizationId)))];
  const [organizations, recipients] = await Promise.all([
    repository.findActiveOrganizations(organizationIds),
    repository.findReminderRecipients(organizationIds),
  ]);
  const active = new Set(organizations.map((organization) => String(organization._id)));
  let scheduled = 0;
  for (const { document, stage } of due) {
    const organizationId = String(document.organizationId);
    if (!active.has(organizationId)) continue;
    for (const recipient of recipients) {
      if (String(recipient.organizationId) !== organizationId) continue;
      const result = await repository.ensureReminder(
        {
          organizationId: document.organizationId,
          documentId: document._id,
          expiryDate: document.expiryDate!,
          stage,
          recipientUserId: recipient.userId,
        },
        now,
      );
      scheduled += result.upsertedCount;
    }
  }
  return scheduled;
}

type ClaimedReminder = NonNullable<Awaited<ReturnType<typeof repository.claimDueReminder>>>;

async function deliver(
  reminder: ClaimedReminder,
  today: string,
  appUrl: string,
): Promise<"sent" | "cancelled"> {
  const [document, user, membership, organization] = await Promise.all([
    repository.findReminderDocument(reminder.organizationId, reminder.documentId),
    repository.findActiveUser(reminder.recipientUserId),
    repository.findActiveMembership(reminder.organizationId, reminder.recipientUserId),
    repository.findOrganizationName(reminder.organizationId),
  ]);
  if (
    !document ||
    document.status !== "accepted" ||
    document.noExpiry ||
    document.expiryDate !== reminder.expiryDate
  ) {
    await repository.markReminderCancelled(reminder._id, "document_changed");
    return "cancelled";
  }
  if (!user || !membership || !organization) {
    await repository.markReminderCancelled(reminder._id, "recipient_inactive");
    return "cancelled";
  }
  const owner = await repository.findOwnerName(
    reminder.organizationId,
    document.subcontractorId,
    document.workerId,
  );
  const daysLeft = daysUntil(reminder.expiryDate, today);
  const content = createExpiryReminderEmailTemplate({
    organizationName: organization.name,
    documentName: document.requirementName,
    ownerName: owner.workerName
      ? `${owner.workerName} (${owner.subcontractorName})`
      : owner.subcontractorName,
    expiryDate: reminder.expiryDate,
    daysLeft,
    documentUrl: new URL(
      `/workspace/${String(reminder.organizationId)}/documents/${String(reminder.documentId)}`,
      appUrl,
    ).toString(),
  });
  await sendTransactionalEmail({
    to: user.email,
    subject:
      daysLeft < 0
        ? `Expired: ${document.requirementName}`
        : daysLeft === 0
          ? `Expires today: ${document.requirementName}`
          : `Expires in ${daysLeft} days: ${document.requirementName}`,
    text: content.text,
    html: content.html,
  });
  return "sent";
}

export async function runExpiryReminders(input: {
  now: Date;
  timeZone: string;
  appUrl: string;
}): Promise<ReminderRunSummary> {
  const today = dateInTimezone(input.now, input.timeZone);
  const summary: ReminderRunSummary = { today, scheduled: 0, sent: 0, failed: 0, cancelled: 0 };
  summary.scheduled = await scheduleDueReminders(today, input.now);
  for (let count = 0; count < maxSendsPerRun; count += 1) {
    const reminder = await repository.claimDueReminder(input.now);
    if (!reminder) break;
    try {
      const outcome = await deliver(reminder, today, input.appUrl);
      if (outcome === "sent") {
        await repository.markReminderSent(reminder._id, input.now);
        summary.sent += 1;
      } else summary.cancelled += 1;
    } catch (error) {
      const code =
        error instanceof Error && error.message === "Resend email is not configured."
          ? "smtp_not_configured"
          : "delivery_failed";
      await repository.markReminderFailed(
        reminder._id,
        code,
        new Date(input.now.getTime() + reminderPolicy.retryDelayMinutes * 60_000),
      );
      summary.failed += 1;
    }
  }
  return summary;
}
