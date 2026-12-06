import { beforeEach, describe, expect, it, vi } from "vitest";
import { Types } from "mongoose";

const { storage, requests, authorizeCurrentTenantAccess, repository } = vi.hoisted(() => ({
  storage: {
    createPrivateUploadUrl: vi.fn(),
    createPrivateDownloadUrl: vi.fn(),
    deletePrivateDocument: vi.fn(),
    getPrivateDocumentDetails: vi.fn(),
    readPrivateDocumentPrefix: vi.fn(),
  },
  requests: {
    findOpenUploadLinkRequest: vi.fn(),
    recordRequestSubmission: vi.fn(),
    resolveUploadLink: vi.fn(),
  },
  authorizeCurrentTenantAccess: vi.fn(),
  repository: {
    createEvidenceDocumentRecord: vi.fn(),
    countRequestUploads: vi.fn(),
    findUploadingDocument: vi.fn(),
    markDocumentUploaded: vi.fn(),
    markDocumentUploadFailed: vi.fn(),
    findSubmittedItemIds: vi.fn(),
    findDownloadableDocument: vi.fn(),
    findRequestItemDocuments: vi.fn(),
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
vi.mock("@/backend/modules/requests/service", () => requests);
vi.mock("@/backend/security/tenant-access", () => ({ authorizeCurrentTenantAccess }));
vi.mock("@/backend/modules/documents/repository", () => repository);

import {
  beginEvidenceUpload,
  completeEvidenceUpload,
  createEvidenceDownloadUrl,
  getUploadLinkRequest,
} from "@/backend/modules/documents/service";

const token = "a".repeat(43);
const organizationId = new Types.ObjectId();
const requestId = new Types.ObjectId();
const insuranceId = new Types.ObjectId();
const itemId = new Types.ObjectId();
const pdfBytes = new Uint8Array([0x25, 0x50, 0x44, 0x46, 0x2d, 0x31, 0x2e, 0x37]);

const openLink = {
  allowed: true,
  status: "viewed",
  request: {
    _id: requestId,
    organizationId,
    ownerType: "company",
    subcontractorId: new Types.ObjectId(),
    items: [
      { _id: itemId, requirementId: insuranceId, requirementName: "Public liability insurance" },
    ],
  },
};

const pdfUpload = {
  itemId: itemId.toString(),
  fileName: "insurance.pdf",
  contentType: "application/pdf",
  size: 2048,
};

describe("beginEvidenceUpload", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    requests.findOpenUploadLinkRequest.mockResolvedValue(openLink);
    repository.countRequestUploads.mockResolvedValue(0);
    storage.createPrivateUploadUrl.mockResolvedValue({
      objectKey: "key",
      uploadUrl: "https://storage.example.test/signed",
      expiresInSeconds: 300,
    });
  });

  it("refuses revoked or expired links before touching storage", async () => {
    requests.findOpenUploadLinkRequest.mockResolvedValue({ allowed: false, reason: "expired" });

    expect(await beginEvidenceUpload(token, pdfUpload)).toEqual({
      allowed: false,
      reason: "expired",
    });
    expect(storage.createPrivateUploadUrl).not.toHaveBeenCalled();
    expect(repository.createEvidenceDocumentRecord).not.toHaveBeenCalled();
  });

  it("refuses a requirement that is not part of the linked request", async () => {
    const result = await beginEvidenceUpload(token, {
      ...pdfUpload,
      itemId: new Types.ObjectId().toString(),
    });

    expect(result).toEqual({ allowed: false, reason: "requirement_not_requested" });
    expect(storage.createPrivateUploadUrl).not.toHaveBeenCalled();
  });

  it("refuses unsupported types, mismatched extensions and oversized files", async () => {
    expect(
      await beginEvidenceUpload(token, {
        ...pdfUpload,
        fileName: "notes.docx",
        contentType: "application/msword",
      }),
    ).toEqual({ allowed: false, reason: "unsupported_type" });
    expect(await beginEvidenceUpload(token, { ...pdfUpload, fileName: "insurance.exe" })).toEqual({
      allowed: false,
      reason: "unsupported_type",
    });
    expect(await beginEvidenceUpload(token, { ...pdfUpload, size: 10 * 1024 * 1024 + 1 })).toEqual({
      allowed: false,
      reason: "too_large",
    });
    expect(storage.createPrivateUploadUrl).not.toHaveBeenCalled();
  });

  it("enforces the per-request upload limit", async () => {
    repository.countRequestUploads.mockResolvedValue(50);

    expect(await beginEvidenceUpload(token, pdfUpload)).toEqual({
      allowed: false,
      reason: "upload_limit",
    });
  });

  it("stores the file under the link's organization and starts it as uploading", async () => {
    const result = await beginEvidenceUpload(token, pdfUpload);

    expect(result).toMatchObject({ allowed: true, expiresInSeconds: 300 });
    const storageInput = storage.createPrivateUploadUrl.mock.calls[0][0];
    expect(storageInput).toMatchObject({
      organizationId: organizationId.toString(),
      contentType: "application/pdf",
      contentLength: 2048,
    });
    const record = repository.createEvidenceDocumentRecord.mock.calls[0][0];
    expect(record).toMatchObject({
      organizationId,
      requestId,
      requestItemId: itemId,
      requirementId: insuranceId,
      ownerType: "company",
      status: "uploading",
    });
    expect(record.status).not.toBe("accepted");
  });
});

describe("completeEvidenceUpload", () => {
  const documentId = new Types.ObjectId().toString();
  const uploading = { _id: documentId, size: 2048, contentType: "application/pdf" };

  beforeEach(() => {
    vi.clearAllMocks();
    requests.findOpenUploadLinkRequest.mockResolvedValue(openLink);
    repository.findUploadingDocument.mockResolvedValue(uploading);
    repository.markDocumentUploaded.mockResolvedValue({ _id: documentId });
    repository.findSubmittedItemIds.mockResolvedValue([itemId]);
    storage.getPrivateDocumentDetails.mockResolvedValue({
      size: 2048,
      contentType: "application/pdf",
    });
    storage.readPrivateDocumentPrefix.mockResolvedValue(pdfBytes);
  });

  it("only completes documents belonging to the link's request", async () => {
    repository.findUploadingDocument.mockResolvedValue(null);

    expect(await completeEvidenceUpload(token, documentId)).toEqual({
      allowed: false,
      reason: "not_found",
    });
    expect(repository.findUploadingDocument).toHaveBeenCalledWith(
      organizationId.toString(),
      requestId.toString(),
      documentId,
    );
    expect(repository.markDocumentUploaded).not.toHaveBeenCalled();
  });

  it("reports a missing object without marking the document uploaded", async () => {
    storage.getPrivateDocumentDetails.mockResolvedValue(null);

    expect(await completeEvidenceUpload(token, documentId)).toEqual({
      allowed: false,
      reason: "upload_missing",
    });
    expect(repository.markDocumentUploaded).not.toHaveBeenCalled();
  });

  it("deletes and fails files whose size or signature does not match", async () => {
    storage.readPrivateDocumentPrefix.mockResolvedValue(new Uint8Array([0x4d, 0x5a, 0, 0]));

    expect(await completeEvidenceUpload(token, documentId)).toEqual({
      allowed: false,
      reason: "invalid_file",
    });
    expect(storage.deletePrivateDocument).toHaveBeenCalledWith(
      organizationId.toString(),
      documentId,
    );
    expect(repository.markDocumentUploadFailed).toHaveBeenCalled();

    vi.clearAllMocks();
    requests.findOpenUploadLinkRequest.mockResolvedValue(openLink);
    repository.findUploadingDocument.mockResolvedValue(uploading);
    storage.getPrivateDocumentDetails.mockResolvedValue({
      size: 9999,
      contentType: "application/pdf",
    });
    expect(await completeEvidenceUpload(token, documentId)).toEqual({
      allowed: false,
      reason: "invalid_file",
    });
    expect(repository.markDocumentUploaded).not.toHaveBeenCalled();
  });

  it("moves a verified upload to Awaiting Review and submits the completed request", async () => {
    const result = await completeEvidenceUpload(token, documentId);

    expect(result).toEqual({
      allowed: true,
      document: { id: documentId, status: "awaiting_review" },
    });
    expect(requests.recordRequestSubmission).toHaveBeenCalledWith(
      organizationId.toString(),
      requestId.toString(),
    );
  });

  it("keeps the request open while other requested items are missing", async () => {
    requests.findOpenUploadLinkRequest.mockResolvedValue({
      ...openLink,
      request: {
        ...openLink.request,
        items: [
          ...openLink.request.items,
          {
            _id: new Types.ObjectId(),
            requirementId: new Types.ObjectId(),
            requirementName: "Safe Pass",
          },
        ],
      },
    });

    await completeEvidenceUpload(token, documentId);

    expect(requests.recordRequestSubmission).not.toHaveBeenCalled();
  });
});

describe("createEvidenceDownloadUrl", () => {
  const documentId = new Types.ObjectId().toString();

  beforeEach(() => {
    vi.clearAllMocks();
    authorizeCurrentTenantAccess.mockResolvedValue({
      allowed: true,
      organizationId: organizationId.toString(),
      role: "contractor_reviewer",
    });
    storage.createPrivateDownloadUrl.mockResolvedValue("https://storage.example.test/download");
  });

  it("refuses users outside the organization", async () => {
    authorizeCurrentTenantAccess.mockResolvedValue({ allowed: false, reason: "forbidden" });

    expect(await createEvidenceDownloadUrl(organizationId.toString(), documentId)).toEqual({
      allowed: false,
      reason: "forbidden",
    });
    expect(storage.createPrivateDownloadUrl).not.toHaveBeenCalled();
  });

  it("refuses documents not found in the verified tenant", async () => {
    repository.findDownloadableDocument.mockResolvedValue(null);

    expect(await createEvidenceDownloadUrl(organizationId.toString(), documentId)).toEqual({
      allowed: false,
      reason: "not_found",
    });
    expect(repository.findDownloadableDocument).toHaveBeenCalledWith(
      organizationId.toString(),
      documentId,
    );
    expect(storage.createPrivateDownloadUrl).not.toHaveBeenCalled();
  });

  it("signs a short-lived download for an authorized reviewer", async () => {
    repository.findDownloadableDocument.mockResolvedValue({ _id: documentId, fileName: "a.pdf" });

    const result = await createEvidenceDownloadUrl(organizationId.toString(), documentId);

    expect(result).toEqual({
      allowed: true,
      url: "https://storage.example.test/download",
      fileName: "a.pdf",
    });
    expect(authorizeCurrentTenantAccess).toHaveBeenCalledWith(
      organizationId.toString(),
      "documents:read",
    );
  });
});

describe("getUploadLinkRequest", () => {
  beforeEach(() => vi.clearAllMocks());

  it("passes inactive link states through without reading documents", async () => {
    requests.resolveUploadLink.mockResolvedValue({ allowed: false, reason: "expired" });

    expect(await getUploadLinkRequest(token)).toEqual({ allowed: false, reason: "expired" });
    expect(repository.findRequestItemDocuments).not.toHaveBeenCalled();
  });

  it("reads documents only for the linked request and reports each item's latest status", async () => {
    const companyItem = new Types.ObjectId().toString();
    const workerItem = new Types.ObjectId().toString();
    requests.resolveUploadLink.mockResolvedValue({
      allowed: true,
      organizationId: organizationId.toString(),
      request: {
        id: requestId.toString(),
        subcontractorName: "BrightSpark Electrical",
        message: "",
        expiresAt: new Date().toISOString(),
        submitted: false,
        items: [
          { id: companyItem, requirementName: "Insurance", workerName: null },
          { id: workerItem, requirementName: "Safe Pass", workerName: "Sam Ellison" },
        ],
      },
    });
    repository.findRequestItemDocuments.mockResolvedValue([
      {
        requestItemId: new Types.ObjectId(companyItem),
        status: "awaiting_review",
        fileName: "insurance-v2.pdf",
        uploadedAt: new Date("2026-12-04"),
      },
      {
        requestItemId: new Types.ObjectId(companyItem),
        status: "rejected",
        fileName: "insurance-v1.pdf",
        uploadedAt: new Date("2026-12-01"),
      },
    ]);

    const result = await getUploadLinkRequest(token);

    expect(repository.findRequestItemDocuments).toHaveBeenCalledWith(
      organizationId.toString(),
      requestId.toString(),
    );
    expect(result.allowed).toBe(true);
    if (!result.allowed) return;
    expect(result.request.items.map((item) => [item.status, item.fileName])).toEqual([
      ["awaiting_review", "insurance-v2.pdf"],
      ["outstanding", null],
    ]);
    expect(result).not.toHaveProperty("organizationId");
  });
});
