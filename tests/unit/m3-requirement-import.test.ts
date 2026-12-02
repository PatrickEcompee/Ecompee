import { beforeEach, describe, expect, it, vi } from "vitest";

const { requireSession, authorizeCurrentTenantAccess, repository, job, template } = vi.hoisted(
  () => {
    const template = { requirements: [] as unknown[] };
    const job = {
      _id: "507f1f77bcf86cd799439011",
      type: "requirements",
      status: "ready",
      expiresAt: new Date(Date.now() + 60_000),
      rows: [
        {
          rowNumber: 2,
          trade: "Electrical",
          normalizedTrade: "electrical",
          name: "Insurance",
          type: "Insurance",
          noExpiry: false,
          renewalMonths: 12,
        },
      ],
      duplicates: [],
    };
    return {
      template,
      job,
      requireSession: vi.fn(),
      authorizeCurrentTenantAccess: vi.fn(),
      repository: {
        findImportJob: vi.fn(),
        withImportTransaction: vi.fn(),
      },
    };
  },
);

vi.mock("@/backend/auth/session", () => ({ requireSession }));
vi.mock("@/backend/security/tenant-access", () => ({ authorizeCurrentTenantAccess }));
vi.mock("@/backend/modules/imports/repository", () => repository);

import { confirmImport } from "@/backend/modules/imports/service";

describe("M3 requirement imports", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    template.requirements = [];
    job.status = "ready";
    requireSession.mockResolvedValue({
      authenticated: true,
      user: { id: "507f1f77bcf86cd799439012" },
    });
    authorizeCurrentTenantAccess.mockResolvedValue({
      allowed: true,
      organizationId: "507f1f77bcf86cd799439013",
      role: "contractor_admin",
    });
    repository.findImportJob.mockResolvedValue(job);
    repository.withImportTransaction.mockImplementation(async (_organizationId, _actorId, work) => {
      const current = { ...job, _id: { toString: () => job._id } };
      const operations = {
        findImportJob: () => ({ exec: async () => current }),
        findRequirementTemplate: () => ({ exec: async () => template }),
        createRequirementTemplate: vi.fn(),
        saveRequirementTemplate: vi.fn(),
        completeImportJob: vi.fn(),
      };
      return work(operations as never);
    });
  });

  it("appends each imported requirement once to an existing trade template", async () => {
    const result = await confirmImport("507f1f77bcf86cd799439013", "507f1f77bcf86cd799439011");

    expect(result.allowed).toBe(true);
    expect(template.requirements).toHaveLength(1);
    expect(template.requirements[0]).toMatchObject({ name: "Insurance", type: "Insurance" });
  });
});
