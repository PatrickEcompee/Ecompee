import { beforeEach, describe, expect, it, vi } from "vitest";
import { Types } from "mongoose";

const { authorizeCurrentTenantAccess, requireSession, repository } = vi.hoisted(() => ({
  authorizeCurrentTenantAccess: vi.fn(),
  requireSession: vi.fn(),
  repository: {
    findReviewableDocuments: vi.fn(),
    findActiveOwners: vi.fn(),
    findOrganizationTemplates: vi.fn(),
    findOpenRequests: vi.fn(),
    findOwnerNames: vi.fn(),
    findDecisionsSince: vi.fn(),
    findRequestEventsSince: vi.fn(),
    findUserRemindersSince: vi.fn(),
    findUserNames: vi.fn(),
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
vi.mock("@/backend/auth/session", () => ({ requireSession }));
vi.mock("@/backend/security/tenant-access", () => ({ authorizeCurrentTenantAccess }));
vi.mock("@/backend/modules/documents/repository", () => repository);

import { listWorkspaceNotifications } from "@/backend/modules/documents/service";

const now = new Date("2027-03-10T12:00:00Z");
const organizationId = new Types.ObjectId().toString();
const otherOrganizationId = new Types.ObjectId().toString();
const userId = new Types.ObjectId().toString();
const reviewerId = new Types.ObjectId();
const subcontractor = { _id: new Types.ObjectId(), name: "Halton", industry: "electrical" };
const requirement = { _id: new Types.ObjectId(), name: "Insurance", scope: "company" };
const uploadedId = new Types.ObjectId();
const expiredId = new Types.ObjectId();

function document(_id: Types.ObjectId, status: string, extra: Record<string, unknown> = {}) {
  return {
    _id,
    subcontractorId: subcontractor._id,
    workerId: null,
    requirementId: requirement._id,
    requirementName: "Insurance",
    fileName: "file.pdf",
    status,
    uploadedAt: new Date("2027-03-09T09:00:00Z"),
    expiryDate: "",
    noExpiry: false,
    ...extra,
  };
}

function allow(role: "contractor_admin" | "contractor_reviewer") {
  authorizeCurrentTenantAccess.mockResolvedValue({ allowed: true, organizationId, role });
}

beforeEach(() => {
  vi.clearAllMocks();
  allow("contractor_admin");
  requireSession.mockResolvedValue({ authenticated: true, user: { id: userId } });
  repository.findReviewableDocuments.mockResolvedValue([
    document(expiredId, "accepted", {
      uploadedAt: new Date("2026-12-01T09:00:00Z"),
      expiryDate: "2027-03-05",
    }),
    document(uploadedId, "awaiting_review"),
  ]);
  repository.findActiveOwners.mockResolvedValue([[subcontractor], []]);
  repository.findOrganizationTemplates.mockResolvedValue([
    { industry: "electrical", requirements: [requirement] },
  ]);
  repository.findOpenRequests.mockResolvedValue([]);
  repository.findOwnerNames.mockResolvedValue([[subcontractor], []]);
  repository.findDecisionsSince.mockResolvedValue([
    {
      ...document(expiredId, "accepted"),
      reviewHistory: [
        {
          action: "rejected",
          actorId: reviewerId,
          reason: "Wrong policy",
          at: new Date("2027-03-08T10:00:00Z"),
        },
      ],
    },
  ]);
  repository.findUserNames.mockResolvedValue([{ _id: reviewerId, name: "Riley Reviewer" }]);
  repository.findRequestEventsSince.mockResolvedValue([
    {
      _id: new Types.ObjectId(),
      subcontractorId: subcontractor._id,
      items: [{ requirementName: "Insurance" }],
      status: "submitted",
      viewedAt: new Date("2027-03-07T10:00:00Z"),
      submittedAt: new Date("2027-03-09T08:00:00Z"),
      expiresAt: new Date("2027-03-20T00:00:00Z"),
    },
  ]);
  repository.findUserRemindersSince.mockResolvedValue([
    {
      documentId: expiredId,
      stage: 15,
      expiryDate: "2027-03-05",
      sentAt: new Date("2027-02-18T09:00:00Z"),
    },
  ]);
});

describe("listWorkspaceNotifications", () => {
  it("lists uploads, decisions, requests, reminders and expiries newest first for admins", async () => {
    const result = await listWorkspaceNotifications(organizationId, now);
    if (!result.allowed) throw new Error("Expected access");

    expect(result.canManage).toBe(true);
    expect(result.notifications.map((item) => item.kind)).toEqual([
      "upload",
      "request_submitted",
      "rejected",
      "request_opened",
      "expired",
      "reminder",
    ]);
    expect(result.notifications[0]).toMatchObject({
      needsAction: true,
      target: { type: "document", documentId: uploadedId.toString() },
    });
    expect(result.notifications[2].detail).toBe("Rejected by Riley Reviewer: Wrong policy");
    expect(repository.findUserRemindersSince.mock.calls[0].slice(0, 2)).toEqual([
      organizationId,
      userId,
    ]);
  });

  it("does not show request activity to staff reviewers", async () => {
    allow("contractor_reviewer");
    const result = await listWorkspaceNotifications(organizationId, now);
    if (!result.allowed) throw new Error("Expected access");

    expect(result.canManage).toBe(false);
    expect(repository.findRequestEventsSince).not.toHaveBeenCalled();
    expect(result.notifications.some((item) => item.kind.startsWith("request"))).toBe(false);
    expect(result.notifications.find((item) => item.kind === "expired")?.target).toEqual({
      type: "document",
      documentId: expiredId.toString(),
    });
  });

  it("denies other workspaces without reading any records", async () => {
    authorizeCurrentTenantAccess.mockResolvedValue({ allowed: false, reason: "forbidden" });
    const denied = await listWorkspaceNotifications(otherOrganizationId, now);

    expect(denied).toEqual({ allowed: false, reason: "forbidden" });
    expect(repository.findReviewableDocuments).not.toHaveBeenCalled();
    expect(repository.findDecisionsSince).not.toHaveBeenCalled();
    expect(repository.findUserRemindersSince).not.toHaveBeenCalled();
  });
});
