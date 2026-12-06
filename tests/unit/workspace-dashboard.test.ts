import { beforeEach, describe, expect, it, vi } from "vitest";
import { Types } from "mongoose";

const { authorizeCurrentTenantAccess, repository } = vi.hoisted(() => ({
  authorizeCurrentTenantAccess: vi.fn(),
  repository: {
    findReviewableDocuments: vi.fn(),
    findActiveOwners: vi.fn(),
    findOrganizationTemplates: vi.fn(),
    findOpenRequests: vi.fn(),
    findOwnerNames: vi.fn(),
    findDecisionsSince: vi.fn(),
    findRequestsSince: vi.fn(),
    findRemindersSentSince: vi.fn(),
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

import { getWorkspaceDashboard } from "@/backend/modules/documents/service";

const now = new Date("2027-03-01T12:00:00Z");
const organizationId = new Types.ObjectId().toString();
const otherOrganizationId = new Types.ObjectId().toString();
const subcontractor = { _id: new Types.ObjectId(), name: "Halton", industry: "electrical" };
const requirements = ["Insurance", "Safe Pass", "Method Statement", "Tax Clearance"].map(
  (name) => ({ _id: new Types.ObjectId(), name, scope: "company" }),
);

function document(index: number, status: string, extra: Record<string, unknown> = {}) {
  return {
    _id: new Types.ObjectId(),
    subcontractorId: subcontractor._id,
    workerId: null,
    requirementId: requirements[index]._id,
    requirementName: requirements[index].name,
    fileName: "file.pdf",
    status,
    uploadedAt: new Date("2027-01-01T09:00:00Z"),
    expiryDate: "",
    noExpiry: false,
    ...extra,
  };
}

beforeEach(() => {
  vi.clearAllMocks();
  authorizeCurrentTenantAccess.mockResolvedValue({ allowed: true, organizationId });
  repository.findReviewableDocuments.mockResolvedValue([
    document(0, "accepted", { expiryDate: "2028-01-01" }),
    document(1, "awaiting_review", { uploadedAt: new Date("2027-03-01T08:00:00Z") }),
    document(2, "accepted", { expiryDate: "2027-03-11" }),
  ]);
  repository.findActiveOwners.mockResolvedValue([[subcontractor], []]);
  repository.findOrganizationTemplates.mockResolvedValue([
    { industry: "electrical", requirements },
  ]);
  repository.findOpenRequests.mockResolvedValue([]);
  repository.findOwnerNames.mockResolvedValue([[subcontractor], []]);
  repository.findDecisionsSince.mockResolvedValue([
    {
      ...document(0, "accepted"),
      reviewHistory: [{ action: "accepted", at: new Date("2027-02-28T10:00:00Z") }],
    },
  ]);
  repository.findRequestsSince.mockResolvedValue([]);
  repository.findRemindersSentSince.mockResolvedValue([]);
});

describe("getWorkspaceDashboard", () => {
  it("counts each status separately and never reports awaiting review as accepted", async () => {
    const result = await getWorkspaceDashboard(organizationId, now);

    expect(result).toMatchObject({
      allowed: true,
      stats: { subcontractors: 1, outstanding: 1, awaitingReview: 1, expiringSoon: 1 },
      flow: { required: 4, requested: 3, received: 3, awaitingReview: 1, accepted: 2 },
      statusCounts: {
        missing: 1,
        requested: 0,
        awaiting_review: 1,
        accepted: 1,
        rejected: 0,
        expiring: 1,
        expired: 0,
      },
      trades: [{ industry: "electrical", count: 1 }],
    });
  });

  it("changes the counts as a document is uploaded, accepted and then expires", async () => {
    const countsFor = async (documents: unknown[], at: Date) => {
      repository.findReviewableDocuments.mockResolvedValue(documents);
      const result = await getWorkspaceDashboard(organizationId, at);
      if (!result.allowed) throw new Error("Expected access");
      return result.statusCounts;
    };
    const uploaded = document(1, "awaiting_review", {
      uploadedAt: new Date("2027-03-01T08:00:00Z"),
    });
    const accepted = document(1, "accepted", { expiryDate: "2027-03-20" });

    const before = await countsFor([], now);
    const afterUpload = await countsFor([uploaded], now);
    const afterReview = await countsFor([accepted], now);
    const afterExpiry = await countsFor([accepted], new Date("2027-03-21T12:00:00Z"));

    expect(before).toMatchObject({ missing: 4, awaiting_review: 0, accepted: 0, expired: 0 });
    expect(afterUpload).toMatchObject({ missing: 3, awaiting_review: 1, accepted: 0 });
    expect(afterReview).toMatchObject({ missing: 3, awaiting_review: 0, expiring: 1, expired: 0 });
    expect(afterExpiry).toMatchObject({ missing: 3, accepted: 0, expiring: 0, expired: 1 });
  });

  it("builds the last seven days of uploads and review decisions", async () => {
    const result = await getWorkspaceDashboard(organizationId, now);
    if (!result.allowed) throw new Error("Expected access");

    expect(result.days).toHaveLength(7);
    expect(result.days[6]).toEqual({ date: "2027-03-01", uploads: 1, decisions: 0 });
    expect(result.days[5]).toEqual({ date: "2027-02-28", uploads: 0, decisions: 1 });
    expect(result.activity.map((item) => item.kind)).toEqual(["upload", "accepted"]);
  });

  it("lists expiring, awaiting review and missing evidence for attention", async () => {
    const result = await getWorkspaceDashboard(organizationId, now);
    if (!result.allowed) throw new Error("Expected access");

    expect(result.attention.map((item) => [item.kind, item.requirementName, item.days])).toEqual([
      ["expiring", "Method Statement", 10],
      ["awaiting_review", "Safe Pass", 0],
      ["missing", "Tax Clearance", null],
    ]);
  });

  it("reads only the verified workspace and denies other workspaces", async () => {
    await getWorkspaceDashboard(organizationId, now);
    expect(repository.findReviewableDocuments).toHaveBeenCalledWith(organizationId);
    expect(repository.findRequestsSince.mock.calls[0][0]).toBe(organizationId);

    authorizeCurrentTenantAccess.mockResolvedValue({ allowed: false, reason: "forbidden" });
    const denied = await getWorkspaceDashboard(otherOrganizationId, now);

    expect(denied).toEqual({ allowed: false, reason: "forbidden" });
    expect(repository.findReviewableDocuments).toHaveBeenCalledTimes(1);
  });
});
