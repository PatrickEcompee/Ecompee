import { describe, expect, it } from "vitest";
import { hasPermission } from "@/shared/constants/permissions";
import { resolveTenantAccess, tenantAccessErrorResponse } from "@/backend/security/tenant-access";

const actor = {
  userId: "user-1",
  role: "contractor_admin" as const,
  memberships: [
    { organizationId: "org-a", role: "contractor_admin" as const },
    { organizationId: "org-b", role: "contractor_reviewer" as const },
  ],
};

describe("authorization helpers", () => {
  it("allows reviewer permissions but denies management permissions", () => {
    expect(hasPermission("contractor_reviewer", "documents:review")).toBe(true);
    expect(hasPermission("contractor_reviewer", "documents:manage")).toBe(false);
    expect(hasPermission("platform_super_admin", "organization:read")).toBe(false);
  });

  it("requires a verified membership in the requested tenant", () => {
    expect(resolveTenantAccess(actor, "org-a", "organization:manage")).toMatchObject({
      allowed: true,
      organizationId: "org-a",
    });
    expect(resolveTenantAccess(actor, "org-b", "organization:manage")).toEqual({
      allowed: false,
      reason: "forbidden",
    });
    expect(resolveTenantAccess(actor, "org-c", "organization:read")).toEqual({
      allowed: false,
      reason: "forbidden",
    });
  });

  it("distinguishes unauthenticated requests", () => {
    expect(resolveTenantAccess(null, "org-a", "documents:read")).toEqual({
      allowed: false,
      reason: "unauthenticated",
    });
  });

  it("maps access failures to consistent safe HTTP responses", async () => {
    const unauthenticated = tenantAccessErrorResponse({
      allowed: false,
      reason: "unauthenticated",
    });
    const forbidden = tenantAccessErrorResponse({ allowed: false, reason: "forbidden" });
    const unavailable = tenantAccessErrorResponse({ allowed: false, reason: "unavailable" });

    expect(unauthenticated?.status).toBe(401);
    expect(forbidden?.status).toBe(403);
    expect(unavailable?.status).toBe(503);
    await expect(unauthenticated?.json()).resolves.toMatchObject({
      success: false,
      error: { code: "UNAUTHENTICATED" },
    });
    await expect(forbidden?.json()).resolves.toMatchObject({
      success: false,
      error: { code: "FORBIDDEN" },
    });
    await expect(unavailable?.json()).resolves.toMatchObject({
      success: false,
      error: { code: "SERVICE_UNAVAILABLE" },
    });
  });
});
