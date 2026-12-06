import { beforeEach, describe, expect, it, vi } from "vitest";
import { Types } from "mongoose";
import { hashActionToken } from "@/backend/auth/action-token";

const { requireSession, authorizeCurrentTenantAccess, sendTransactionalEmail, repository } =
  vi.hoisted(() => ({
    requireSession: vi.fn(),
    authorizeCurrentTenantAccess: vi.fn(),
    sendTransactionalEmail: vi.fn(),
    repository: {
      findActiveSubcontractor: vi.fn(),
      findActiveWorkers: vi.fn(),
      findRequirementTemplates: vi.fn(),
      findOrganizationName: vi.fn(),
      createDocumentRequestRecord: vi.fn(),
      findDocumentRequests: vi.fn(),
      findDocumentRequest: vi.fn(),
      findSubcontractorNames: vi.fn(),
      findWorkerNames: vi.fn(),
      revokeDocumentRequestRecord: vi.fn(),
      reissueDocumentRequestRecord: vi.fn(),
      findDocumentRequestByTokenHash: vi.fn(),
      markDocumentRequestViewed: vi.fn(),
      markDocumentRequestSubmitted: vi.fn(),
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
vi.mock("@/backend/database/mongoose", () => ({ connectDatabase: vi.fn() }));
vi.mock("@/backend/auth/session", () => ({ requireSession }));
vi.mock("@/backend/security/tenant-access", () => ({ authorizeCurrentTenantAccess }));
vi.mock("@/backend/integrations/email/mailer", () => ({ sendTransactionalEmail }));
vi.mock("@/backend/modules/requests/repository", () => repository);
vi.mock("@/config/env", () => ({
  getServerEnv: () => ({ APP_URL: "https://app.example.test", REQUEST_LINK_TTL_DAYS: 7 }),
}));

import {
  createDocumentRequest,
  reissueDocumentRequestLink,
  resolveRequestStatus,
  resolveUploadLink,
  revokeDocumentRequest,
} from "@/backend/modules/requests/service";

const organizationId = "507f1f77bcf86cd799439013";
const subcontractorId = new Types.ObjectId();
const workerId = new Types.ObjectId();
const insuranceId = new Types.ObjectId();
const safePassId = new Types.ObjectId();
const dayMs = 24 * 60 * 60 * 1000;

const companyInput = {
  subcontractorId: subcontractorId.toString(),
  items: [{ requirementId: insuranceId.toString() }],
  message: "Please upload your insurance.",
};

function storedRequest(overrides: Record<string, unknown> = {}) {
  return {
    _id: new Types.ObjectId(),
    organizationId: new Types.ObjectId(organizationId),
    subcontractorId,
    items: [
      {
        _id: new Types.ObjectId(),
        requirementId: insuranceId,
        requirementName: "Public liability insurance",
        custom: false,
      },
    ],
    recipientEmail: "office@brightspark.test",
    message: "Please upload your insurance.",
    status: "sent",
    expiresAt: new Date(Date.now() + 5 * dayMs),
    createdAt: new Date(),
    ...overrides,
  };
}

describe("document requests", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    requireSession.mockResolvedValue({
      authenticated: true,
      user: { id: "507f1f77bcf86cd799439012" },
    });
    authorizeCurrentTenantAccess.mockResolvedValue({
      allowed: true,
      organizationId,
      role: "contractor_admin",
    });
    repository.findActiveSubcontractor.mockResolvedValue({
      _id: subcontractorId,
      name: "BrightSpark Electrical",
      email: "office@brightspark.test",
      industry: "construction",
    });
    repository.findActiveWorkers.mockResolvedValue([
      { _id: workerId, name: "Sam Ellison", industry: "construction" },
    ]);
    repository.findRequirementTemplates.mockResolvedValue([
      {
        industry: "construction",
        requirements: [
          { _id: insuranceId, name: "Public liability insurance", scope: "company" },
          { _id: safePassId, name: "Safe Pass card", scope: "worker" },
        ],
      },
    ]);
    repository.findOrganizationName.mockResolvedValue({ name: "Greenfield Construction" });
    repository.createDocumentRequestRecord.mockImplementation(async (values) => ({
      toObject: () => ({
        _id: new Types.ObjectId(),
        createdAt: new Date(),
        ...values,
        items: values.items.map((item: object) => ({ _id: new Types.ObjectId(), ...item })),
      }),
    }));
    repository.findSubcontractorNames.mockResolvedValue([
      { _id: subcontractorId, name: "BrightSpark Electrical" },
    ]);
    repository.findWorkerNames.mockResolvedValue([{ _id: workerId, name: "Sam Ellison" }]);
    sendTransactionalEmail.mockResolvedValue(undefined);
  });

  it("refuses to create a request for a workspace the user cannot manage", async () => {
    authorizeCurrentTenantAccess.mockResolvedValue({ allowed: false, reason: "forbidden" });

    const result = await createDocumentRequest(organizationId, companyInput);

    expect(result).toEqual({ allowed: false, reason: "forbidden" });
    expect(authorizeCurrentTenantAccess).toHaveBeenCalledWith(organizationId, "documents:manage");
    expect(repository.createDocumentRequestRecord).not.toHaveBeenCalled();
    expect(sendTransactionalEmail).not.toHaveBeenCalled();
  });

  it("only looks up the subcontractor inside the verified tenant", async () => {
    repository.findActiveSubcontractor.mockResolvedValue(null);

    const result = await createDocumentRequest(organizationId, companyInput);

    expect(result).toEqual({ allowed: false, reason: "not_found" });
    expect(repository.findActiveSubcontractor).toHaveBeenCalledWith(
      organizationId,
      subcontractorId.toString(),
    );
    expect(repository.createDocumentRequestRecord).not.toHaveBeenCalled();
  });

  it("refuses workers that are not active under the subcontractor in this tenant", async () => {
    repository.findActiveWorkers.mockResolvedValue([]);

    const result = await createDocumentRequest(organizationId, {
      ...companyInput,
      items: [{ requirementId: safePassId.toString(), workerId: workerId.toString() }],
    });

    expect(result).toEqual({ allowed: false, reason: "not_found" });
    expect(repository.findActiveWorkers).toHaveBeenCalledWith(
      organizationId,
      subcontractorId.toString(),
      [workerId.toString()],
    );
    expect(repository.createDocumentRequestRecord).not.toHaveBeenCalled();
  });

  it("rejects checklist items requested for the wrong evidence owner", async () => {
    expect(
      await createDocumentRequest(organizationId, {
        ...companyInput,
        items: [{ requirementId: safePassId.toString() }],
      }),
    ).toEqual({ allowed: false, reason: "requirement_not_found" });
    expect(
      await createDocumentRequest(organizationId, {
        ...companyInput,
        items: [{ requirementId: insuranceId.toString(), workerId: workerId.toString() }],
      }),
    ).toEqual({ allowed: false, reason: "requirement_not_found" });
    expect(repository.createDocumentRequestRecord).not.toHaveBeenCalled();
  });

  it("creates one request for company, worker and custom items with a hashed link", async () => {
    const before = Date.now();
    const result = await createDocumentRequest(organizationId, {
      ...companyInput,
      items: [
        { requirementId: insuranceId.toString() },
        { requirementId: safePassId.toString(), workerId: workerId.toString() },
        { name: "Site induction record", workerId: workerId.toString() },
      ],
    });

    expect(result.allowed).toBe(true);
    if (!result.allowed) return;
    const values = repository.createDocumentRequestRecord.mock.calls[0][0];
    const token = new URL(result.uploadUrl).pathname.split("/").pop()!;
    expect(values.tokenHash).toBe(hashActionToken(token));
    expect(JSON.stringify(values)).not.toContain(token);
    expect(values.organizationId.toString()).toBe(organizationId);
    expect(values.expiresAt.getTime()).toBeGreaterThanOrEqual(before + 7 * dayMs);
    expect(values.items).toMatchObject([
      { requirementId: insuranceId, requirementName: "Public liability insurance", custom: false },
      { requirementId: safePassId, workerId, custom: false },
      { requirementName: "Site induction record", workerId, custom: true },
    ]);
    expect(result.record.items.map((item) => item.workerName)).toEqual([
      null,
      "Sam Ellison",
      "Sam Ellison",
    ]);
    expect(JSON.stringify(result.record)).not.toContain(values.tokenHash);
  });

  it("uses the chosen link expiry when one is selected", async () => {
    const before = Date.now();
    await createDocumentRequest(organizationId, { ...companyInput, expiresInDays: 30 });

    const values = repository.createDocumentRequestRecord.mock.calls[0][0];
    expect(values.expiresAt.getTime()).toBeGreaterThanOrEqual(before + 30 * dayMs);
    expect(values.expiresAt.getTime()).toBeLessThan(before + 31 * dayMs);
  });

  it("emails the link to the subcontractor and reports when email cannot be sent", async () => {
    const sent = await createDocumentRequest(organizationId, companyInput);
    expect(sent).toMatchObject({ allowed: true, emailSent: true });
    const message = sendTransactionalEmail.mock.calls[0][0];
    expect(message.to).toBe("office@brightspark.test");
    expect(message.text).toContain("Public liability insurance");
    expect(message.html).toContain("Greenfield Construction");

    sendTransactionalEmail.mockRejectedValue(new Error("Resend email is not configured."));
    const unsent = await createDocumentRequest(organizationId, companyInput);
    expect(unsent).toMatchObject({ allowed: true, emailSent: false });
  });

  it("refuses revoke and reissue for users without document management permission", async () => {
    authorizeCurrentTenantAccess.mockResolvedValue({ allowed: false, reason: "forbidden" });
    const requestId = new Types.ObjectId().toString();

    expect(await revokeDocumentRequest(organizationId, requestId)).toEqual({
      allowed: false,
      reason: "forbidden",
    });
    expect(await reissueDocumentRequestLink(organizationId, requestId)).toEqual({
      allowed: false,
      reason: "forbidden",
    });
    expect(repository.revokeDocumentRequestRecord).not.toHaveBeenCalled();
    expect(repository.reissueDocumentRequestRecord).not.toHaveBeenCalled();
  });

  it("revokes only within the verified tenant", async () => {
    repository.revokeDocumentRequestRecord.mockResolvedValue(null);
    const requestId = new Types.ObjectId().toString();

    const result = await revokeDocumentRequest(organizationId, requestId);

    expect(result).toEqual({ allowed: false, reason: "not_found" });
    expect(repository.revokeDocumentRequestRecord).toHaveBeenCalledWith(
      organizationId,
      requestId,
      "507f1f77bcf86cd799439012",
    );
  });

  it("issues a fresh token hash and resends the email when a link is reissued", async () => {
    repository.reissueDocumentRequestRecord.mockImplementation(async (_org, _id, values) =>
      storedRequest({ expiresAt: values.expiresAt }),
    );

    const result = await reissueDocumentRequestLink(
      organizationId,
      new Types.ObjectId().toString(),
    );

    expect(result).toMatchObject({ allowed: true, emailSent: true });
    if (!result.allowed) return;
    const values = repository.reissueDocumentRequestRecord.mock.calls[0][2];
    const token = new URL(result.uploadUrl).pathname.split("/").pop()!;
    expect(values.tokenHash).toBe(hashActionToken(token));
    expect(sendTransactionalEmail.mock.calls[0][0].text).toContain(result.uploadUrl);
  });
});

describe("upload link resolution", () => {
  const token = "a".repeat(43);

  beforeEach(() => {
    vi.clearAllMocks();
    repository.findSubcontractorNames.mockResolvedValue([
      { _id: subcontractorId, name: "BrightSpark Electrical" },
    ]);
    repository.findWorkerNames.mockResolvedValue([]);
  });

  it("rejects malformed and unknown tokens without exposing data", async () => {
    expect(await resolveUploadLink("not-a-token")).toEqual({ allowed: false, reason: "invalid" });
    expect(repository.findDocumentRequestByTokenHash).not.toHaveBeenCalled();

    repository.findDocumentRequestByTokenHash.mockResolvedValue(null);
    expect(await resolveUploadLink(token)).toEqual({ allowed: false, reason: "invalid" });
    expect(repository.findDocumentRequestByTokenHash).toHaveBeenCalledWith(hashActionToken(token));
  });

  it("refuses revoked and expired links", async () => {
    repository.findDocumentRequestByTokenHash.mockResolvedValue(
      storedRequest({ status: "revoked" }),
    );
    expect(await resolveUploadLink(token)).toEqual({ allowed: false, reason: "revoked" });

    repository.findDocumentRequestByTokenHash.mockResolvedValue(
      storedRequest({ expiresAt: new Date(Date.now() - 1000) }),
    );
    expect(await resolveUploadLink(token)).toEqual({ allowed: false, reason: "expired" });
    expect(repository.markDocumentRequestViewed).not.toHaveBeenCalled();
  });

  it("returns only the linked request's items and marks it viewed", async () => {
    const request = storedRequest();
    repository.findDocumentRequestByTokenHash.mockResolvedValue(request);

    const result = await resolveUploadLink(token);

    expect(result.allowed).toBe(true);
    if (!result.allowed) return;
    expect(result.request.items).toEqual([
      {
        id: request.items[0]._id.toString(),
        requirementName: "Public liability insurance",
        workerName: null,
      },
    ]);
    expect(result.request).not.toHaveProperty("organizationId");
    expect(result.request).not.toHaveProperty("recipientEmail");
    expect(repository.findSubcontractorNames).toHaveBeenCalledWith(organizationId, [
      subcontractorId.toString(),
    ]);
    expect(repository.markDocumentRequestViewed).toHaveBeenCalledWith(request._id.toString());
  });
});

describe("resolveRequestStatus", () => {
  const now = new Date("2026-12-04T12:00:00Z");

  it("reports open links past their expiry as expired", () => {
    expect(resolveRequestStatus({ status: "sent", expiresAt: new Date("2026-12-03") }, now)).toBe(
      "expired",
    );
    expect(resolveRequestStatus({ status: "viewed", expiresAt: new Date("2026-12-10") }, now)).toBe(
      "viewed",
    );
  });

  it("keeps submitted and revoked states after expiry", () => {
    const expired = new Date("2026-12-01");
    expect(resolveRequestStatus({ status: "submitted", expiresAt: expired }, now)).toBe(
      "submitted",
    );
    expect(resolveRequestStatus({ status: "revoked", expiresAt: expired }, now)).toBe("revoked");
  });
});
