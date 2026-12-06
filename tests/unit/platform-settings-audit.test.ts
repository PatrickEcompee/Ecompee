import { beforeEach, describe, expect, it, vi } from "vitest";
import { Types } from "mongoose";
import { dueReminderStage, reminderWindow } from "@/backend/modules/reminders/schedule";
import { validateUploadDeclaration } from "@/shared/constants/uploads";
import {
  auditLogQuerySchema,
  reminderSettingsInputSchema,
  uploadSettingsInputSchema,
} from "@/shared/validations/platform-settings";

const { requireSession, settingsRepository, auditRepository } = vi.hoisted(() => ({
  requireSession: vi.fn(),
  settingsRepository: { findPlatformSettings: vi.fn(), savePlatformSettings: vi.fn() },
  auditRepository: {
    createAuditEvent: vi.fn(),
    findAuditEvents: vi.fn(),
    countAuditEvents: vi.fn(),
    findOrganizationNames: vi.fn(),
    findUserNames: vi.fn(),
  },
}));

vi.mock("@/backend/auth/session", () => ({ requireSession }));
vi.mock("@/backend/modules/platform-settings/repository", () => settingsRepository);
vi.mock("@/backend/modules/audit/repository", () => auditRepository);

import { listAuditLog, recordAuditEvent } from "@/backend/modules/audit/service";
import { getReminderStages, getUploadRules } from "@/backend/modules/platform-settings/rules";
import {
  getPlatformSettings,
  updateReminderSettings,
  updateUploadSettings,
} from "@/backend/modules/platform-settings/service";

const superAdminId = new Types.ObjectId().toString();
const tenantAdminId = new Types.ObjectId().toString();
const organizationId = new Types.ObjectId();
const megabyte = 1024 * 1024;

function signedInAs(id: string, platformRole: "platform_super_admin" | null) {
  requireSession.mockResolvedValue({ authenticated: true, user: { id, platformRole } });
}

beforeEach(() => {
  vi.clearAllMocks();
  signedInAs(superAdminId, "platform_super_admin");
  settingsRepository.findPlatformSettings.mockResolvedValue(null);
  settingsRepository.savePlatformSettings.mockImplementation(async (values) => values);
  auditRepository.createAuditEvent.mockResolvedValue({});
});

describe("platform settings validation", () => {
  it("accepts PDF, JPG and PNG only and needs at least one type", () => {
    const valid = { allowedTypes: ["application/pdf"], maxFileSizeMb: "10" };
    expect(uploadSettingsInputSchema.parse(valid)).toEqual({
      allowedTypes: ["application/pdf"],
      maxFileSizeMb: 10,
    });
    for (const allowedTypes of [
      [],
      ["application/vnd.openxmlformats-officedocument.wordprocessingml.document"],
      ["image/png", "image/png"],
    ])
      expect(uploadSettingsInputSchema.safeParse({ ...valid, allowedTypes }).success).toBe(false);
  });

  it("keeps the maximum file size a whole number from 1 to 25 MB", () => {
    const size = (maxFileSizeMb: unknown) =>
      uploadSettingsInputSchema.safeParse({ allowedTypes: ["image/png"], maxFileSizeMb }).success;
    expect([size(1), size(25)]).toEqual([true, true]);
    expect([size(0), size(26), size(2.5), size("")]).toEqual([false, false, false, false]);
  });

  it("accepts listed reminder stages only and keeps at least one", () => {
    expect(reminderSettingsInputSchema.parse({ stages: [60, 0] })).toEqual({ stages: [60, 0] });
    for (const stages of [[], [45], [30, 30], ["30"]])
      expect(reminderSettingsInputSchema.safeParse({ stages }).success).toBe(false);
  });

  it("accepts listed audit ranges only", () => {
    expect(auditLogQuerySchema.parse({}).range).toBe("90 days");
    expect(auditLogQuerySchema.safeParse({ range: "1 year" }).success).toBe(false);
  });
});

describe("saved settings in use", () => {
  it("checks uploads against the saved types and size", () => {
    const rules = { allowedTypes: ["application/pdf" as const], maxFileSizeMb: 2 };
    const file = (fileName: string, contentType: string, size: number) =>
      validateUploadDeclaration({ fileName, contentType, size }, rules);
    expect(file("photo.png", "image/png", 100)).toBe("unsupported_type");
    expect(file("cert.pdf", "application/pdf", 2 * megabyte + 1)).toBe("too_large");
    expect(file("cert.pdf", "application/pdf", 2 * megabyte)).toBe("ok");
  });

  it("skips reminder stages that are switched off", () => {
    expect(dueReminderStage(25, [60, 15, 0])).toBe(60);
    expect(dueReminderStage(45, [30, 15])).toBeNull();
    expect(dueReminderStage(-1, [60, 30])).toBeNull();
    expect(dueReminderStage(-1, [0])).toBe(0);
    expect(reminderWindow("2027-01-01", [30, 0]).to).toBe("2027-01-31");
  });

  it("falls back to the defaults when nothing valid is saved", async () => {
    expect(await getUploadRules()).toEqual({
      allowedTypes: ["application/pdf", "image/jpeg", "image/png"],
      maxFileSizeMb: 10,
    });
    expect(await getReminderStages()).toEqual([60, 30, 15, 0]);
    settingsRepository.findPlatformSettings.mockResolvedValue({
      uploads: { allowedTypes: ["image/png", "text/html"], maxFileSizeMb: 90 },
      reminders: { stages: [0, 30, 7] },
    });
    expect(await getUploadRules()).toEqual({ allowedTypes: ["image/png"], maxFileSizeMb: 10 });
    expect(await getReminderStages()).toEqual([30, 0]);
  });
});

describe("platform settings access", () => {
  it("lets only a Super Admin read or change settings", async () => {
    signedInAs(tenantAdminId, null);
    expect(await getPlatformSettings()).toEqual({ allowed: false, reason: "forbidden" });
    expect(await updateUploadSettings({ allowedTypes: ["image/png"], maxFileSizeMb: 5 })).toEqual({
      allowed: false,
      reason: "forbidden",
    });
    expect(await updateReminderSettings({ stages: [30] })).toEqual({
      allowed: false,
      reason: "forbidden",
    });
    requireSession.mockResolvedValue({ authenticated: false, session: null });
    expect(await getPlatformSettings()).toEqual({ allowed: false, reason: "unauthenticated" });
    expect(settingsRepository.savePlatformSettings).not.toHaveBeenCalled();
    expect(auditRepository.createAuditEvent).not.toHaveBeenCalled();
  });

  it("saves upload settings and records who changed them", async () => {
    const result = await updateUploadSettings({
      allowedTypes: ["image/png", "application/pdf"],
      maxFileSizeMb: 20,
    });
    expect(result).toEqual({
      allowed: true,
      settings: {
        uploads: { allowedTypes: ["application/pdf", "image/png"], maxFileSizeMb: 20 },
        reminders: { stages: [60, 30, 15, 0] },
      },
    });
    const [values, updatedBy] = settingsRepository.savePlatformSettings.mock.calls[0];
    expect(values).toEqual({
      uploads: { allowedTypes: ["application/pdf", "image/png"], maxFileSizeMb: 20 },
    });
    expect(updatedBy.toString()).toBe(superAdminId);
    const event = auditRepository.createAuditEvent.mock.calls[0][0];
    expect(Object.keys(event).sort()).toEqual([
      "action",
      "actorType",
      "actorUserId",
      "occurredAt",
      "targetType",
    ]);
    expect(event).toMatchObject({
      action: "settings.uploads_updated",
      actorType: "user",
      targetType: "platform_settings",
    });
    expect(event.actorUserId.toString()).toBe(superAdminId);
  });

  it("saves reminder stages in schedule order", async () => {
    await updateReminderSettings({ stages: [0, 60] });
    expect(settingsRepository.savePlatformSettings.mock.calls[0][0]).toEqual({
      reminders: { stages: [60, 0] },
    });
    expect(auditRepository.createAuditEvent.mock.calls[0][0].action).toBe(
      "settings.reminders_updated",
    );
  });
});

describe("audit events", () => {
  it("stores only the action, actor, workspace, target and time", async () => {
    const targetId = new Types.ObjectId();
    const at = new Date("2027-02-01T09:00:00Z");
    expect(
      await recordAuditEvent({
        action: "document.rejected",
        actorType: "user",
        actorUserId: tenantAdminId,
        organizationId: organizationId.toString(),
        targetType: "document",
        targetId,
        occurredAt: at,
        reason: "Blurry scan",
        fileName: "passport.pdf",
      } as Parameters<typeof recordAuditEvent>[0]),
    ).toBe(true);
    const event = auditRepository.createAuditEvent.mock.calls[0][0];
    expect(Object.keys(event).sort()).toEqual([
      "action",
      "actorType",
      "actorUserId",
      "occurredAt",
      "organizationId",
      "targetId",
      "targetType",
    ]);
    expect(event.occurredAt).toBe(at);
    expect(event.targetId.toString()).toBe(targetId.toString());
  });

  it("never breaks the action when the audit write fails", async () => {
    auditRepository.createAuditEvent.mockRejectedValue(new Error("database down"));
    await expect(
      recordAuditEvent({
        action: "document.uploaded",
        actorType: "upload_link",
        targetType: "document",
      }),
    ).resolves.toBe(false);
  });

  it("shows the audit log only to a Super Admin", async () => {
    signedInAs(tenantAdminId, null);
    expect(await listAuditLog("30 days")).toEqual({ allowed: false, reason: "forbidden" });
    expect(auditRepository.findAuditEvents).not.toHaveBeenCalled();
  });

  it("lists summary rows with names but no customer details", async () => {
    const now = new Date("2027-02-10T12:00:00Z");
    const eventId = new Types.ObjectId();
    auditRepository.findAuditEvents.mockResolvedValue([
      {
        _id: eventId,
        organizationId,
        actorType: "user",
        actorUserId: new Types.ObjectId(tenantAdminId),
        action: "document.accepted",
        targetType: "document",
        occurredAt: new Date("2027-02-09T10:00:00Z"),
      },
      {
        _id: new Types.ObjectId(),
        organizationId,
        actorType: "upload_link",
        action: "document.uploaded",
        targetType: "document",
        occurredAt: new Date("2027-02-08T10:00:00Z"),
      },
      {
        _id: new Types.ObjectId(),
        actorType: "user",
        actorUserId: new Types.ObjectId(),
        action: "settings.reminders_updated",
        targetType: "platform_settings",
        occurredAt: new Date("2027-02-07T10:00:00Z"),
      },
    ]);
    auditRepository.countAuditEvents.mockResolvedValue(3);
    auditRepository.findOrganizationNames.mockResolvedValue([
      { _id: organizationId, name: "Greenfield Construction" },
    ]);
    auditRepository.findUserNames.mockResolvedValue([
      { _id: new Types.ObjectId(tenantAdminId), name: "Aoife Byrne" },
    ]);

    const result = await listAuditLog("7 days", now);

    expect(auditRepository.findAuditEvents.mock.calls[0][0]).toEqual(
      new Date("2027-02-03T12:00:00Z"),
    );
    expect(result).toEqual({
      allowed: true,
      total: 3,
      rows: [
        {
          id: eventId.toString(),
          occurredAt: "2027-02-09T10:00:00.000Z",
          action: "document.accepted",
          category: "Reviews",
          actorName: "Aoife Byrne",
          organizationName: "Greenfield Construction",
          targetType: "document",
        },
        expect.objectContaining({
          actorName: "Subcontractor upload link",
          category: "Uploads",
        }),
        expect.objectContaining({
          actorName: "Former user",
          organizationName: null,
          category: "Settings",
        }),
      ],
    });
  });

  it("reads every event for All time", async () => {
    auditRepository.findAuditEvents.mockResolvedValue([]);
    auditRepository.countAuditEvents.mockResolvedValue(0);
    await listAuditLog("All time");
    expect(auditRepository.findAuditEvents.mock.calls[0][0]).toBeNull();
    expect(auditRepository.countAuditEvents).toHaveBeenCalledWith(null);
  });
});
