import { beforeEach, describe, expect, it, vi } from "vitest";
import { Types } from "mongoose";

const { authorizeCurrentTenantAccess, repository } = vi.hoisted(() => ({
  authorizeCurrentTenantAccess: vi.fn(),
  repository: {
    findAcceptedDocuments: vi.fn(),
    findDocumentReminders: vi.fn(),
    findOwnerNames: vi.fn(),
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
vi.mock("@/backend/integrations/storage/r2", () => ({}));
vi.mock("@/backend/modules/requests/service", () => ({}));
vi.mock("@/backend/auth/session", () => ({}));
vi.mock("@/backend/security/tenant-access", () => ({ authorizeCurrentTenantAccess }));
vi.mock("@/backend/modules/documents/repository", () => repository);

import { listExpiryCalendar } from "@/backend/modules/documents/service";

const now = new Date("2027-03-01T12:00:00Z");
const organizationId = new Types.ObjectId().toString();
const otherOrganizationId = new Types.ObjectId().toString();
const subcontractorId = new Types.ObjectId();

function accepted(expiryDate: string | null, extra: Record<string, unknown> = {}) {
  return {
    _id: new Types.ObjectId(),
    subcontractorId,
    workerId: null,
    requirementId: new Types.ObjectId(),
    requirementName: `Document ${expiryDate ?? "no expiry"}`,
    expiryDate: expiryDate ?? "",
    noExpiry: expiryDate === null,
    uploadedAt: new Date("2027-01-01T00:00:00Z"),
    ...extra,
  };
}

beforeEach(() => {
  vi.clearAllMocks();
  authorizeCurrentTenantAccess.mockResolvedValue({ allowed: true, organizationId });
  repository.findOwnerNames.mockResolvedValue([[{ _id: subcontractorId, name: "Halton" }], []]);
  repository.findDocumentReminders.mockResolvedValue([]);
});

describe("listExpiryCalendar", () => {
  it("counts due soon, overdue, upcoming and no-expiry evidence", async () => {
    repository.findAcceptedDocuments.mockResolvedValue([
      accepted("2027-03-01"),
      accepted("2027-03-31"),
      accepted("2027-04-01"),
      accepted("2027-02-28"),
      accepted(null),
    ]);

    const result = await listExpiryCalendar(organizationId, now);

    expect(result).toMatchObject({
      allowed: true,
      today: "2027-03-01",
      stats: { dueSoon: 2, overdue: 1, upcoming: 3, noExpiry: 1 },
    });
    if (!result.allowed) return;
    expect(result.items.map((item) => item.expiryDate)).toEqual([
      "2027-02-28",
      "2027-03-01",
      "2027-03-31",
      "2027-04-01",
    ]);
    expect(result.items.map((item) => item.status)).toEqual([
      "expired",
      "expiring",
      "expiring",
      "expiring",
    ]);
  });

  it("only counts the newest accepted document for each requirement and owner", async () => {
    const requirementId = new Types.ObjectId();
    repository.findAcceptedDocuments.mockResolvedValue([
      accepted("2028-01-01", { requirementId }),
      accepted("2027-02-01", { requirementId }),
    ]);

    const result = await listExpiryCalendar(organizationId, now);

    expect(result).toMatchObject({ stats: { overdue: 0, upcoming: 1 } });
  });

  it("marks each reminder stage as sent, failed, scheduled or not sent", async () => {
    const document = accepted("2027-03-21");
    repository.findAcceptedDocuments.mockResolvedValue([document]);
    repository.findDocumentReminders.mockResolvedValue([
      {
        documentId: document._id,
        expiryDate: "2027-03-21",
        stage: 30,
        status: "failed",
      },
      {
        documentId: document._id,
        expiryDate: "2027-03-21",
        stage: 15,
        status: "sent",
        sentAt: new Date("2027-03-01T08:00:00Z"),
      },
      {
        documentId: document._id,
        expiryDate: "2026-12-01",
        stage: 60,
        status: "sent",
        sentAt: new Date("2026-10-02T08:00:00Z"),
      },
    ]);

    const result = await listExpiryCalendar(organizationId, now);

    if (!result.allowed) throw new Error("Expected access");
    expect(result.items[0].reminders).toEqual([
      { stage: 60, date: "2027-01-20", state: "not_sent" },
      { stage: 30, date: "2027-02-19", state: "failed" },
      { stage: 15, date: "2027-03-06", state: "sent" },
      { stage: 0, date: "2027-03-21", state: "scheduled" },
    ]);
    expect(result.history).toEqual([
      {
        kind: "reminder",
        stage: 15,
        requirementName: document.requirementName,
        subcontractorName: "Halton",
        at: "2027-03-01T08:00:00.000Z",
      },
      {
        kind: "reminder",
        stage: 60,
        requirementName: document.requirementName,
        subcontractorName: "Halton",
        at: "2026-10-02T08:00:00.000Z",
      },
    ]);
  });

  it("reads only the verified workspace and denies other workspaces", async () => {
    repository.findAcceptedDocuments.mockResolvedValue([]);

    await listExpiryCalendar(organizationId, now);
    expect(repository.findAcceptedDocuments).toHaveBeenCalledWith(organizationId);

    authorizeCurrentTenantAccess.mockResolvedValue({ allowed: false, reason: "forbidden" });
    const denied = await listExpiryCalendar(otherOrganizationId, now);

    expect(denied).toEqual({ allowed: false, reason: "forbidden" });
    expect(repository.findAcceptedDocuments).toHaveBeenCalledTimes(1);
  });
});
