import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Types } from "mongoose";

const { authorizeCurrentTenantAccess, requireSession, repository, storage } = vi.hoisted(() => ({
  storage: { getPrivateDocumentDetails: vi.fn() },
  authorizeCurrentTenantAccess: vi.fn(),
  requireSession: vi.fn(),
  repository: {
    findReviewableDocument: vi.fn(),
    recordReviewDecision: vi.fn(),
    updateDocumentMetadata: vi.fn(),
    findReviewableDocuments: vi.fn(),
    findOwnerNames: vi.fn(),
    countActiveReviewers: vi.fn(),
    findDocumentHistory: vi.fn(),
    findUserNames: vi.fn(),
    findDownloadableDocument: vi.fn(),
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
vi.mock("@/backend/integrations/storage/r2", () => storage);
vi.mock("@/backend/modules/requests/service", () => ({}));
vi.mock("@/backend/auth/session", () => ({ requireSession }));
vi.mock("@/backend/security/tenant-access", () => ({ authorizeCurrentTenantAccess }));
vi.mock("@/backend/modules/documents/repository", () => repository);

import {
  checkEvidencePreview,
  getEvidenceDocument,
  listReviewQueue,
  resolveEvidenceStatus,
  reviewEvidenceDocument,
  updateEvidenceDocumentMetadata,
} from "@/backend/modules/documents/service";
import {
  documentMetadataInputSchema,
  reviewDecisionInputSchema,
} from "@/backend/modules/documents/validation";
import { recordAuditEvent } from "@/backend/modules/audit/service";

const organizationId = new Types.ObjectId().toString();
const otherOrganizationId = new Types.ObjectId().toString();
const documentId = new Types.ObjectId().toString();
const reviewerId = new Types.ObjectId().toString();
const allowed = { allowed: true, organizationId, role: "contractor_reviewer" };

const accept = reviewDecisionInputSchema.parse({
  decision: "accepted",
  expiryDate: "2029-11-17",
  issuer: "CITB",
});
const reject = reviewDecisionInputSchema.parse({
  decision: "rejected",
  reason: "The card has expired.",
});

beforeEach(() => {
  vi.clearAllMocks();
  authorizeCurrentTenantAccess.mockResolvedValue(allowed);
  requireSession.mockResolvedValue({ authenticated: true, user: { id: reviewerId } });
});

describe("review decision validation", () => {
  it("requires an expiry date or an explicit no-expiry decision to accept", () => {
    expect(reviewDecisionInputSchema.safeParse({ decision: "accepted" }).success).toBe(false);
    expect(
      reviewDecisionInputSchema.safeParse({ decision: "accepted", noExpiry: true }).success,
    ).toBe(true);
    expect(
      reviewDecisionInputSchema.safeParse({
        decision: "accepted",
        noExpiry: true,
        expiryDate: "2029-01-01",
      }).success,
    ).toBe(false);
  });

  it("rejects an issue date after the expiry date", () => {
    expect(
      reviewDecisionInputSchema.safeParse({
        decision: "accepted",
        issueDate: "2030-01-01",
        expiryDate: "2029-01-01",
      }).success,
    ).toBe(false);
    expect(
      documentMetadataInputSchema.safeParse({ issueDate: "2030-01-01", expiryDate: "2029-01-01" })
        .success,
    ).toBe(false);
  });

  it("requires a reason to reject", () => {
    expect(reviewDecisionInputSchema.safeParse({ decision: "rejected" }).success).toBe(false);
    expect(
      reviewDecisionInputSchema.safeParse({ decision: "rejected", reason: "   " }).success,
    ).toBe(false);
  });
});

describe("reviewEvidenceDocument", () => {
  it("records an acceptance with reviewer, time and expiry in an appended history entry", async () => {
    repository.recordReviewDecision.mockResolvedValue({ status: "accepted" });

    const result = await reviewEvidenceDocument(organizationId, documentId, accept);

    expect(result).toEqual({ allowed: true, status: "accepted" });
    expect(authorizeCurrentTenantAccess).toHaveBeenCalledWith(organizationId, "documents:review");
    const [org, id, values, event] = repository.recordReviewDecision.mock.calls[0];
    expect(org).toBe(organizationId);
    expect(id).toBe(documentId);
    expect(values).toMatchObject({
      status: "accepted",
      expiryDate: "2029-11-17",
      noExpiry: false,
      issuer: "CITB",
    });
    expect(values.reviewedBy.toString()).toBe(reviewerId);
    expect(values.reviewedAt).toBeInstanceOf(Date);
    expect(event).toMatchObject({ action: "accepted", expiryDate: "2029-11-17" });
    expect(event.actorId.toString()).toBe(reviewerId);
    expect(vi.mocked(recordAuditEvent)).toHaveBeenCalledWith({
      action: "document.accepted",
      actorType: "user",
      actorUserId: reviewerId,
      organizationId,
      targetType: "document",
      targetId: documentId,
      occurredAt: values.reviewedAt,
    });
  });

  it("records a rejection reason without setting an expiry", async () => {
    repository.recordReviewDecision.mockResolvedValue({ status: "rejected" });

    await reviewEvidenceDocument(organizationId, documentId, reject);

    const [, , values, event] = repository.recordReviewDecision.mock.calls[0];
    expect(values).toMatchObject({ status: "rejected", rejectionReason: "The card has expired." });
    expect(values).not.toHaveProperty("expiryDate");
    expect(event).toMatchObject({ action: "rejected", reason: "The card has expired." });
    const audit = vi.mocked(recordAuditEvent).mock.calls[0][0];
    expect(audit.action).toBe("document.rejected");
    expect(JSON.stringify(audit)).not.toContain("The card has expired.");
  });

  it("does not overwrite an earlier decision", async () => {
    repository.recordReviewDecision.mockResolvedValue(null);
    repository.findReviewableDocument.mockResolvedValue({ status: "accepted" });

    const result = await reviewEvidenceDocument(organizationId, documentId, reject);

    expect(result).toEqual({ allowed: false, reason: "already_decided" });
    expect(recordAuditEvent).not.toHaveBeenCalled();
  });

  it("denies users without review permission", async () => {
    authorizeCurrentTenantAccess.mockResolvedValue({ allowed: false, reason: "forbidden" });

    const result = await reviewEvidenceDocument(organizationId, documentId, accept);

    expect(result).toEqual({ allowed: false, reason: "forbidden" });
    expect(repository.recordReviewDecision).not.toHaveBeenCalled();
  });

  it("denies another organization's workspace", async () => {
    authorizeCurrentTenantAccess.mockImplementation(async (requested: string) =>
      requested === organizationId ? allowed : { allowed: false, reason: "forbidden" },
    );

    const result = await reviewEvidenceDocument(otherOrganizationId, documentId, accept);

    expect(result).toEqual({ allowed: false, reason: "forbidden" });
    expect(repository.recordReviewDecision).not.toHaveBeenCalled();
  });

  it("only writes through the verified organization", async () => {
    authorizeCurrentTenantAccess.mockResolvedValue({ ...allowed, organizationId });
    repository.recordReviewDecision.mockResolvedValue(null);
    repository.findReviewableDocument.mockResolvedValue(null);

    const result = await reviewEvidenceDocument(organizationId, documentId, accept);

    expect(result).toEqual({ allowed: false, reason: "not_found" });
    expect(repository.recordReviewDecision.mock.calls[0][0]).toBe(organizationId);
  });
});

describe("updateEvidenceDocumentMetadata", () => {
  it("keeps an expiry decision on accepted documents", async () => {
    repository.findReviewableDocument.mockResolvedValue({ status: "accepted" });

    const result = await updateEvidenceDocumentMetadata(
      organizationId,
      documentId,
      documentMetadataInputSchema.parse({ issuer: "CITB" }),
    );

    expect(result).toEqual({ allowed: false, reason: "expiry_required" });
    expect(repository.updateDocumentMetadata).not.toHaveBeenCalled();
  });

  it("records a correction in the history", async () => {
    repository.findReviewableDocument.mockResolvedValue({ status: "accepted" });
    repository.updateDocumentMetadata.mockResolvedValue({ _id: documentId });

    const result = await updateEvidenceDocumentMetadata(
      organizationId,
      documentId,
      documentMetadataInputSchema.parse({ expiryDate: "2030-01-31", note: "Typo fixed" }),
    );

    expect(result).toEqual({ allowed: true });
    const [, , values, event] = repository.updateDocumentMetadata.mock.calls[0];
    expect(values).toMatchObject({ expiryDate: "2030-01-31" });
    expect(event).toMatchObject({ action: "metadata_updated", note: "Typo fixed" });
  });
});

describe("read access", () => {
  it("lets reviewers read the queue but not other workspaces", async () => {
    authorizeCurrentTenantAccess.mockResolvedValueOnce({ allowed: false, reason: "forbidden" });
    expect(await listReviewQueue(otherOrganizationId)).toEqual({
      allowed: false,
      reason: "forbidden",
    });
    expect(repository.findReviewableDocuments).not.toHaveBeenCalled();
    expect(authorizeCurrentTenantAccess).toHaveBeenCalledWith(
      otherOrganizationId,
      "documents:read",
    );
  });

  it("returns not found for a document outside the workspace", async () => {
    repository.findReviewableDocument.mockResolvedValue(null);
    expect(await getEvidenceDocument(organizationId, documentId)).toEqual({
      allowed: false,
      reason: "not_found",
    });
    expect(repository.findReviewableDocument).toHaveBeenCalledWith(organizationId, documentId);
  });
});

describe("resolveEvidenceStatus", () => {
  const now = new Date("2026-12-04T12:00:00Z");

  it("marks accepted evidence as expiring within 60 days and expired after the date", () => {
    expect(resolveEvidenceStatus({ status: "accepted", expiryDate: "2027-06-01" }, now)).toBe(
      "accepted",
    );
    expect(resolveEvidenceStatus({ status: "accepted", expiryDate: "2027-01-15" }, now)).toBe(
      "expiring",
    );
    expect(resolveEvidenceStatus({ status: "accepted", expiryDate: "2026-12-03" }, now)).toBe(
      "expired",
    );
    expect(resolveEvidenceStatus({ status: "accepted", noExpiry: true }, now)).toBe("accepted");
    expect(resolveEvidenceStatus({ status: "awaiting_review" }, now)).toBe("awaiting_review");
  });
});

describe("checkEvidencePreview", () => {
  it("confirms a readable file without downloading it", async () => {
    repository.findDownloadableDocument.mockResolvedValue({ contentType: "application/pdf" });
    storage.getPrivateDocumentDetails.mockResolvedValue({
      size: 2048,
      contentType: "application/pdf",
    });

    expect(await checkEvidencePreview(organizationId, documentId)).toEqual({
      allowed: true,
      size: 2048,
      contentType: "application/pdf",
    });
    expect(authorizeCurrentTenantAccess).toHaveBeenCalledWith(organizationId, "documents:read");
    expect(storage.getPrivateDocumentDetails).toHaveBeenCalledWith(organizationId, documentId);
  });

  it("denies another workspace before touching storage", async () => {
    authorizeCurrentTenantAccess.mockResolvedValue({ allowed: false, reason: "forbidden" });

    expect(await checkEvidencePreview(otherOrganizationId, documentId)).toEqual({
      allowed: false,
      reason: "forbidden",
    });
    expect(repository.findDownloadableDocument).not.toHaveBeenCalled();
    expect(storage.getPrivateDocumentDetails).not.toHaveBeenCalled();
  });

  it("reports a missing stored file as not found", async () => {
    repository.findDownloadableDocument.mockResolvedValue({ contentType: "application/pdf" });
    storage.getPrivateDocumentDetails.mockResolvedValue(null);

    expect(await checkEvidencePreview(organizationId, documentId)).toEqual({
      allowed: false,
      reason: "not_found",
    });
  });
});

describe("document date rules", () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2027-03-01T12:00:00Z"));
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it("does not accept a document with an expiry date in the past", () => {
    const accept = (expiryDate: string) =>
      reviewDecisionInputSchema.safeParse({ decision: "accepted", expiryDate }).success;
    expect(accept("2027-02-28")).toBe(false);
    expect(accept("2027-03-01")).toBe(true);
    expect(accept("2027-03-02")).toBe(true);
  });

  it("does not allow an issue date in the future", () => {
    const accept = (issueDate: string) =>
      reviewDecisionInputSchema.safeParse({
        decision: "accepted",
        expiryDate: "2030-01-01",
        issueDate,
      }).success;
    expect(accept("2027-03-02")).toBe(false);
    expect(accept("2027-03-01")).toBe(true);
    expect(
      documentMetadataInputSchema.safeParse({ issueDate: "2027-03-02", expiryDate: "2030-01-01" })
        .success,
    ).toBe(false);
  });

  it("rejects a changed expiry date in the past when editing details", async () => {
    repository.findReviewableDocument.mockResolvedValue({
      status: "accepted",
      expiryDate: "2027-06-01",
    });

    const result = await updateEvidenceDocumentMetadata(
      organizationId,
      documentId,
      documentMetadataInputSchema.parse({ expiryDate: "2027-02-01" }),
    );

    expect(result).toEqual({ allowed: false, reason: "expiry_in_past" });
    expect(repository.updateDocumentMetadata).not.toHaveBeenCalled();
  });

  it("still lets an expired document's other details be corrected", async () => {
    repository.findReviewableDocument.mockResolvedValue({
      status: "accepted",
      expiryDate: "2027-01-15",
    });
    repository.updateDocumentMetadata.mockResolvedValue({ _id: documentId });

    const result = await updateEvidenceDocumentMetadata(
      organizationId,
      documentId,
      documentMetadataInputSchema.parse({ expiryDate: "2027-01-15", issuer: "CITB" }),
    );

    expect(result).toEqual({ allowed: true });
  });
});
