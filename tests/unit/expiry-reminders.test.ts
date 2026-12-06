import { beforeEach, describe, expect, it, vi } from "vitest";
import { Types } from "mongoose";

const { repository, sendTransactionalEmail } = vi.hoisted(() => ({
  sendTransactionalEmail: vi.fn(),
  repository: {
    findAcceptedDocumentsExpiringBetween: vi.fn(),
    findNewerAcceptedDocuments: vi.fn(),
    findActiveOrganizations: vi.fn(),
    findReminderRecipients: vi.fn(),
    ensureReminder: vi.fn(),
    claimDueReminder: vi.fn(),
    findReminderDocument: vi.fn(),
    findActiveUser: vi.fn(),
    findActiveMembership: vi.fn(),
    findOrganizationName: vi.fn(),
    findOwnerName: vi.fn(),
    markReminderSent: vi.fn(),
    markReminderFailed: vi.fn(),
    markReminderCancelled: vi.fn(),
  },
}));

vi.mock("@/backend/modules/audit/service", () => ({ recordAuditEvent: vi.fn() }));
vi.mock("@/backend/modules/platform-settings/rules", () => ({
  getUploadRules: async () => ({
    allowedTypes: ["application/pdf", "image/jpeg", "image/png"],
    maxFileSizeMb: 10,
  }),
  getReminderStages: async () => [60, 30, 15, 0],
}));
vi.mock("@/backend/integrations/email/mailer", () => ({ sendTransactionalEmail }));
vi.mock("@/backend/modules/reminders/repository", () => repository);

import {
  addDays,
  dateInTimezone,
  daysUntil,
  dueReminderStage,
  reminderWindow,
} from "@/backend/modules/reminders/schedule";
import { runExpiryReminders } from "@/backend/modules/reminders/service";

const now = new Date("2027-03-01T09:00:00Z");
const today = "2027-03-01";
const organizationId = new Types.ObjectId();
const otherOrganizationId = new Types.ObjectId();
const adminId = new Types.ObjectId();
const subcontractorId = new Types.ObjectId();
const run = () =>
  runExpiryReminders({ now, timeZone: "Europe/Dublin", appUrl: "https://app.example.test" });

function evidence(daysLeft: number, extra: Record<string, unknown> = {}) {
  return {
    _id: new Types.ObjectId(),
    organizationId,
    subcontractorId,
    requirementId: new Types.ObjectId(),
    requirementName: `Document ${daysLeft}`,
    expiryDate: addDays(today, daysLeft),
    noExpiry: false,
    status: "accepted",
    uploadedAt: new Date("2026-01-01T00:00:00Z"),
    ...extra,
  };
}

beforeEach(() => {
  vi.clearAllMocks();
  repository.findNewerAcceptedDocuments.mockResolvedValue([]);
  repository.findActiveOrganizations.mockResolvedValue([
    { _id: organizationId, name: "Greenfield" },
  ]);
  repository.findReminderRecipients.mockResolvedValue([{ organizationId, userId: adminId }]);
  repository.ensureReminder.mockResolvedValue({ upsertedCount: 1 });
  repository.claimDueReminder.mockResolvedValue(null);
});

describe("reminder schedule", () => {
  it("selects the 60, 30 and 15 day and expiry-day stages", () => {
    expect(dueReminderStage(61)).toBeNull();
    expect(dueReminderStage(60)).toBe(60);
    expect(dueReminderStage(30)).toBe(30);
    expect(dueReminderStage(15)).toBe(15);
    expect(dueReminderStage(0)).toBe(0);
  });

  it("catches up on the latest missed stage only", () => {
    expect(dueReminderStage(45)).toBe(60);
    expect(dueReminderStage(20)).toBe(30);
    expect(dueReminderStage(3)).toBe(15);
    expect(dueReminderStage(-7)).toBe(0);
    expect(dueReminderStage(-8)).toBeNull();
  });

  it("counts calendar days across month ends, leap days and the Dublin timezone", () => {
    expect(daysUntil("2028-03-01", "2028-02-28")).toBe(2);
    expect(daysUntil("2027-03-01", "2027-02-28")).toBe(1);
    expect(dateInTimezone(new Date("2027-06-30T23:30:00Z"), "Europe/Dublin")).toBe("2027-07-01");
    expect(dateInTimezone(new Date("2027-01-31T23:30:00Z"), "Europe/Dublin")).toBe("2027-01-31");
    expect(reminderWindow(today)).toEqual({ from: "2027-02-22", to: "2027-04-30" });
  });
});

describe("runExpiryReminders scheduling", () => {
  it("queues one reminder per due stage for company admins", async () => {
    repository.findAcceptedDocumentsExpiringBetween.mockResolvedValue([
      evidence(60),
      evidence(30),
      evidence(15),
      evidence(0),
      evidence(40),
    ]);

    const summary = await run();

    expect(repository.findAcceptedDocumentsExpiringBetween).toHaveBeenCalledWith(
      "2027-02-22",
      "2027-04-30",
    );
    const stages = repository.ensureReminder.mock.calls.map(([key]) => key.stage);
    expect(stages).toEqual([60, 30, 15, 0, 60]);
    expect(repository.ensureReminder.mock.calls[0][0]).toMatchObject({
      organizationId,
      recipientUserId: adminId,
      expiryDate: "2027-04-30",
    });
    expect(summary).toMatchObject({ today, scheduled: 5, sent: 0 });
  });

  it("does not queue reminders outside the stages, for replaced documents or inactive workspaces", async () => {
    const replaced = evidence(15);
    repository.findAcceptedDocumentsExpiringBetween.mockResolvedValue([
      evidence(-8),
      replaced,
      evidence(30, { organizationId: otherOrganizationId }),
    ]);
    repository.findNewerAcceptedDocuments.mockResolvedValue([
      { organizationId, subcontractorId, requirementId: replaced.requirementId },
    ]);

    const summary = await run();

    expect(repository.ensureReminder).not.toHaveBeenCalled();
    expect(summary.scheduled).toBe(0);
  });

  it("only queues for recipients of the document's own workspace", async () => {
    repository.findAcceptedDocumentsExpiringBetween.mockResolvedValue([evidence(30)]);
    repository.findReminderRecipients.mockResolvedValue([
      { organizationId: otherOrganizationId, userId: new Types.ObjectId() },
      { organizationId, userId: adminId },
    ]);

    await run();

    expect(repository.ensureReminder).toHaveBeenCalledTimes(1);
    expect(repository.ensureReminder.mock.calls[0][0].recipientUserId).toBe(adminId);
  });

  it("does not count an existing reminder as newly scheduled", async () => {
    repository.findAcceptedDocumentsExpiringBetween.mockResolvedValue([evidence(30)]);
    repository.ensureReminder.mockResolvedValue({ upsertedCount: 0 });

    expect((await run()).scheduled).toBe(0);
  });
});

describe("runExpiryReminders delivery", () => {
  const document = evidence(15, { requirementName: "Public Liability Insurance" });
  const reminder = {
    _id: new Types.ObjectId(),
    organizationId,
    documentId: document._id,
    expiryDate: document.expiryDate,
    stage: 15,
    recipientUserId: adminId,
    attempts: 1,
  };

  beforeEach(() => {
    repository.findAcceptedDocumentsExpiringBetween.mockResolvedValue([]);
    repository.claimDueReminder.mockResolvedValueOnce(reminder).mockResolvedValue(null);
    repository.findReminderDocument.mockResolvedValue(document);
    repository.findActiveUser.mockResolvedValue({ _id: adminId, email: "admin@example.test" });
    repository.findActiveMembership.mockResolvedValue({ _id: new Types.ObjectId() });
    repository.findOrganizationName.mockResolvedValue({ name: "Greenfield" });
    repository.findOwnerName.mockResolvedValue({
      subcontractorName: "Halton Electrical",
      workerName: "",
    });
  });

  it("emails the recipient and records the reminder as sent", async () => {
    const summary = await run();

    expect(sendTransactionalEmail).toHaveBeenCalledTimes(1);
    const message = sendTransactionalEmail.mock.calls[0][0];
    expect(message.to).toBe("admin@example.test");
    expect(message.subject).toBe("Expires in 15 days: Public Liability Insurance");
    expect(message.text).toContain(
      `https://app.example.test/workspace/${organizationId}/documents/${document._id}`,
    );
    expect(repository.findReminderDocument).toHaveBeenCalledWith(organizationId, document._id);
    expect(repository.markReminderSent).toHaveBeenCalledWith(reminder._id, now);
    expect(summary).toMatchObject({ sent: 1, failed: 0 });
  });

  it("records a failed delivery for retry without throwing", async () => {
    sendTransactionalEmail.mockRejectedValue(new Error("Resend email is not configured."));

    const summary = await run();

    expect(repository.markReminderFailed).toHaveBeenCalledWith(
      reminder._id,
      "smtp_not_configured",
      new Date(now.getTime() + 60 * 60_000),
    );
    expect(repository.markReminderSent).not.toHaveBeenCalled();
    expect(summary).toMatchObject({ sent: 0, failed: 1 });
  });

  it("cancels the reminder when the expiry changed or the document became non-expiring", async () => {
    repository.findReminderDocument.mockResolvedValue({ ...document, noExpiry: true });

    const summary = await run();

    expect(sendTransactionalEmail).not.toHaveBeenCalled();
    expect(repository.markReminderCancelled).toHaveBeenCalledWith(reminder._id, "document_changed");
    expect(summary.cancelled).toBe(1);
  });

  it("cancels the reminder when the recipient is no longer an active company admin", async () => {
    repository.findActiveMembership.mockResolvedValue(null);

    await run();

    expect(sendTransactionalEmail).not.toHaveBeenCalled();
    expect(repository.markReminderCancelled).toHaveBeenCalledWith(
      reminder._id,
      "recipient_inactive",
    );
  });
});
