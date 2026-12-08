import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("@/backend/modules/audit/service", () => ({ recordAuditEvent: vi.fn() }));
vi.mock("@/backend/modules/compliance/industry-repository", () => ({
  findIndustryByValue: vi.fn(),
}));
vi.mock("@/backend/modules/documents/service", () => ({ listPortalRequests: vi.fn() }));
vi.mock("@/backend/modules/requests/repository", () => ({}));
vi.mock("@/backend/modules/requests/service", () => ({ issueDocumentRequest: vi.fn() }));
vi.mock("@/backend/modules/subcontractors/repository", () => ({
  findSubcontractorIndustry: vi.fn(),
}));
vi.mock("@/backend/modules/workers/repository", () => ({
  countPortalWorkers: vi.fn(),
  createWorkerRecord: vi.fn(),
  findOwnPortalWorker: vi.fn(),
  isWorkerInUse: vi.fn(),
  updateOwnPortalWorker: vi.fn(),
}));
vi.mock("@/backend/modules/portal/service", () => ({ listCurrentPortals: vi.fn() }));

import { listCurrentPortals } from "@/backend/modules/portal/service";
import {
  createPortalDocumentRequest,
  createPortalWorker,
  updatePortalWorker,
} from "@/backend/modules/portal/workers-service";
import { issueDocumentRequest } from "@/backend/modules/requests/service";
import * as subcontractorsRepository from "@/backend/modules/subcontractors/repository";
import * as workersRepository from "@/backend/modules/workers/repository";

const workerId = "e".repeat(24);

beforeEach(() => {
  vi.resetAllMocks();
  vi.mocked(listCurrentPortals).mockResolvedValue({
    authenticated: true,
    userId: "user-1",
    userName: "Sub",
    portals: [{ id: "portal-1", organizationId: "org-1", subcontractorId: "sub-1" }],
  } as never);
  vi.mocked(workersRepository.findOwnPortalWorker).mockResolvedValue({
    sharedWithCompany: false,
  } as never);
  vi.mocked(workersRepository.updateOwnPortalWorker).mockResolvedValue({
    matchedCount: 1,
  } as never);
});

describe("portal workers", () => {
  it("only requests documents for the signed-in subcontractor's own company and email", async () => {
    const items = [{ name: "Safety card", workerId }];
    await createPortalDocumentRequest("portal-1", {
      subcontractorId: "someone-else",
      recipientEmail: "other@example.com",
      items,
      message: "",
    });
    expect(issueDocumentRequest).toHaveBeenCalledWith("org-1", "user-1", {
      subcontractorId: "sub-1",
      recipientEmail: undefined,
      items,
      message: "",
    });
    await createPortalDocumentRequest("portal-2", { subcontractorId: "sub-1", items, message: "" });
    expect(issueDocumentRequest).toHaveBeenCalledTimes(1);
  });

  it("refuses another subcontractor's portal", async () => {
    await expect(
      createPortalWorker("portal-2", { name: "A", industry: "construction", role: "B" }),
    ).resolves.toEqual({
      allowed: false,
      reason: "not_found",
    });
    expect(workersRepository.createWorkerRecord).not.toHaveBeenCalled();
  });

  it("adds a worker that is hidden from the company", async () => {
    vi.mocked(subcontractorsRepository.findSubcontractorIndustry).mockResolvedValue({
      industry: "Electrical",
    } as never);
    vi.mocked(workersRepository.countPortalWorkers).mockResolvedValue(0);
    await createPortalWorker("portal-1", {
      name: "Sara",
      industry: "Electrical",
      role: "Operative",
    });
    expect(workersRepository.createWorkerRecord).toHaveBeenCalledWith(
      expect.objectContaining({
        organizationId: "org-1",
        subcontractorId: "sub-1",
        addedByPortal: true,
        sharedWithCompany: false,
      }),
    );
  });

  it("refuses an industry that is not on the subcontractor's list", async () => {
    vi.mocked(subcontractorsRepository.findSubcontractorIndustry).mockResolvedValue({
      industry: "construction",
    } as never);
    vi.mocked(workersRepository.countPortalWorkers).mockResolvedValue(0);
    await expect(
      createPortalWorker("portal-1", { name: "Sara", industry: "Private", role: "Operative" }),
    ).resolves.toEqual({ allowed: false, reason: "invalid_industry" });
    expect(workersRepository.createWorkerRecord).not.toHaveBeenCalled();
  });

  it("does not change a worker the company added", async () => {
    vi.mocked(workersRepository.findOwnPortalWorker).mockResolvedValue(null);
    await expect(updatePortalWorker("portal-1", workerId, { name: "X" })).resolves.toEqual({
      allowed: false,
      reason: "not_found",
    });
    expect(workersRepository.updateOwnPortalWorker).not.toHaveBeenCalled();
  });

  it("keeps a worker shared once the company has records for it", async () => {
    vi.mocked(workersRepository.findOwnPortalWorker).mockResolvedValue({
      sharedWithCompany: true,
    } as never);
    vi.mocked(workersRepository.isWorkerInUse).mockResolvedValue(true);
    await expect(updatePortalWorker("portal-1", workerId, { shared: false })).resolves.toEqual({
      allowed: false,
      reason: "in_use",
    });
  });
});
