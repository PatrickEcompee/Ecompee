import { describe, expect, it } from "vitest";
import { resolveMfaEligibility } from "@/backend/modules/users/service";

const ownerMembership = {
  organizationId: "org-1",
  ownerUserId: "user-1",
  role: "contractor_admin",
  status: "active",
};

describe("MFA self-service eligibility", () => {
  it("allows Super Admins and an active owner Company Admin", () => {
    expect(
      resolveMfaEligibility({ id: "super-1", platformRole: "platform_super_admin" }, []),
    ).toEqual({ eligible: true, organizationId: null });
    expect(resolveMfaEligibility({ id: "user-1", platformRole: null }, [ownerMembership])).toEqual({
      eligible: true,
      organizationId: "org-1",
    });
  });

  it("denies non-owner admins, reviewers, inactive memberships and unauthenticated actors", () => {
    expect(
      resolveMfaEligibility({ id: "user-2", platformRole: null }, [ownerMembership]).eligible,
    ).toBe(false);
    expect(
      resolveMfaEligibility({ id: "user-1", platformRole: null }, [
        { ...ownerMembership, role: "contractor_reviewer" },
      ]).eligible,
    ).toBe(false);
    expect(
      resolveMfaEligibility({ id: "user-1", platformRole: null }, [
        { ...ownerMembership, status: "suspended" },
      ]).eligible,
    ).toBe(false);
    expect(resolveMfaEligibility(null, [ownerMembership]).eligible).toBe(false);
  });

  it("resolves eligibility only from the authenticated actor and trusted membership data", () => {
    const actor = { id: "user-2", platformRole: null };
    expect(resolveMfaEligibility(actor, [ownerMembership])).toEqual({
      eligible: false,
      organizationId: null,
    });
  });
});
