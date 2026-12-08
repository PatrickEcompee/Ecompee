import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("@/backend/modules/documents/service", () => ({ listPortalRequests: vi.fn() }));
vi.mock("@/backend/modules/requests/repository", () => ({ findSubcontractorRequest: vi.fn() }));
vi.mock("@/backend/modules/portal/service", () => ({ listCurrentPortals: vi.fn() }));

import { listCurrentPortals } from "@/backend/modules/portal/service";
import * as requestsRepository from "@/backend/modules/requests/repository";
import { resolvePortalUpload } from "@/backend/modules/portal/requests-service";

const requestId = "d".repeat(24);

beforeEach(() => {
  vi.resetAllMocks();
  vi.mocked(listCurrentPortals).mockResolvedValue({
    authenticated: true,
    userId: "user-1",
    userName: "Sub",
    portals: [{ organizationId: "org-1", subcontractorId: "sub-1" }],
  } as never);
});

describe("portal upload access", () => {
  it("requires a signed-in user", async () => {
    vi.mocked(listCurrentPortals).mockResolvedValue({ authenticated: false });
    await expect(resolvePortalUpload(requestId)).resolves.toEqual({
      allowed: false,
      reason: "unauthenticated",
    });
  });

  it("refuses a request that belongs to another subcontractor", async () => {
    vi.mocked(requestsRepository.findSubcontractorRequest).mockResolvedValue(null);
    await expect(resolvePortalUpload(requestId)).resolves.toEqual({
      allowed: false,
      reason: "not_found",
    });
    expect(requestsRepository.findSubcontractorRequest).toHaveBeenCalledWith(
      "org-1",
      "sub-1",
      requestId,
    );
  });

  it("scopes the upload to the user's own subcontractor record", async () => {
    vi.mocked(requestsRepository.findSubcontractorRequest).mockResolvedValue({} as never);
    await expect(resolvePortalUpload(requestId)).resolves.toEqual({
      allowed: true,
      source: { organizationId: "org-1", subcontractorId: "sub-1", requestId, userId: "user-1" },
    });
  });
});
