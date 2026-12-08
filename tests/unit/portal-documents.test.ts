import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("@/backend/modules/documents/repository", () => ({ findReviewableDocument: vi.fn() }));
vi.mock("@/backend/modules/documents/service", () => ({
  checkStoredPreview: vi.fn(),
  createStoredDownloadUrl: vi.fn(),
  decideEvidenceDocument: vi.fn(),
  loadEvidenceDetail: vi.fn(),
  openStoredPreview: vi.fn(),
}));
vi.mock("@/backend/modules/workers/repository", () => ({ findWorkers: vi.fn() }));
vi.mock("@/backend/modules/portal/service", () => ({ listCurrentPortals: vi.fn() }));

import * as documentsRepository from "@/backend/modules/documents/repository";
import { decideEvidenceDocument } from "@/backend/modules/documents/service";
import { reviewPortalDocument } from "@/backend/modules/portal/documents-service";
import { listCurrentPortals } from "@/backend/modules/portal/service";
import * as workersRepository from "@/backend/modules/workers/repository";

const documentId = "d".repeat(24);
const decision = { decision: "rejected" as const, reason: "Wrong file", note: "" };
const stored = (values: Record<string, unknown>) =>
  vi.mocked(documentsRepository.findReviewableDocument).mockResolvedValue(values as never);

beforeEach(() => {
  vi.resetAllMocks();
  vi.mocked(listCurrentPortals).mockResolvedValue({
    authenticated: true,
    userId: "user-1",
    portals: [{ id: "portal-1", organizationId: "org-1", subcontractorId: "sub-1" }],
  } as never);
  vi.mocked(workersRepository.findWorkers).mockResolvedValue([{}] as never);
});

describe("portal document review", () => {
  it("reviews a shared worker's document", async () => {
    stored({ subcontractorId: "sub-1", workerId: "worker-1" });
    await reviewPortalDocument("portal-1", documentId, decision);
    expect(decideEvidenceDocument).toHaveBeenCalledWith(
      "org-1",
      documentId,
      "user-1",
      decision,
      true,
    );
  });

  it.each([
    ["another subcontractor's document", { subcontractorId: "sub-2", workerId: "worker-1" }],
    ["a company document", { subcontractorId: "sub-1" }],
  ])("refuses %s", async (_label, values) => {
    stored(values);
    await expect(reviewPortalDocument("portal-1", documentId, decision)).resolves.toEqual({
      allowed: false,
      reason: "not_found",
    });
    expect(decideEvidenceDocument).not.toHaveBeenCalled();
  });

  it("refuses a worker that is not shared", async () => {
    stored({ subcontractorId: "sub-1", workerId: "worker-1" });
    vi.mocked(workersRepository.findWorkers).mockResolvedValue([]);
    await reviewPortalDocument("portal-1", documentId, decision);
    expect(decideEvidenceDocument).not.toHaveBeenCalled();
  });
});
