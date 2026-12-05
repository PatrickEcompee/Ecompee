import { describe, expect, it, vi } from "vitest";

vi.mock("@/backend/modules/users/models/user", () => ({
  User: { updateOne: vi.fn() },
}));
import {
  runCompanyAdminMfaReset,
  type MfaResetRepository,
} from "@/backend/modules/security/service";
import { resetOwnerMfaByUserId } from "@/backend/modules/security/repository";
import { User } from "@/backend/modules/users/models/user";

const target = {
  userId: "owner-1",
  organizationId: "org-1",
  email: "owner@example.com",
  isActiveOwnerAdmin: true,
  hasMfaState: true,
};
const input = {
  email: target.email,
  verificationReference: "call-1042",
  reason: "Owner confirmed request by recorded company contact.",
  ownerContactVerified: true as const,
};

function makeRepository() {
  const state = {
    target: target as typeof target | null,
    reset: false,
    audits: [] as Array<Record<string, unknown>>,
  };
  const repository: MfaResetRepository = {
    findOwnerCompanyAdminByEmail: async () => state.target,
    resetOwnerMfa: async () => {
      if (!state.target) return false;
      state.reset = true;
      return true;
    },
    writeAudit: async (event) => {
      state.audits.push(event);
    },
  };
  return { repository, state };
}

describe("Company Admin MFA recovery", () => {
  it("rejects unauthenticated and non-Super-Admin actors without changing account state", async () => {
    const unauthenticated = makeRepository();
    await expect(
      runCompanyAdminMfaReset(null, input, unauthenticated.repository),
    ).rejects.toMatchObject({ reason: "unauthenticated" });
    const companyAdmin = makeRepository();
    await expect(
      runCompanyAdminMfaReset(
        { id: "owner-1", platformRole: null },
        input,
        companyAdmin.repository,
      ),
    ).rejects.toMatchObject({ reason: "forbidden" });
    expect(unauthenticated.state.reset || companyAdmin.state.reset).toBe(false);
  });

  it("requires owner-contact verification details and only resets an active owner Company Admin", async () => {
    const noEvidence = makeRepository();
    await expect(
      runCompanyAdminMfaReset(
        { id: "super-1", platformRole: "platform_super_admin" },
        { ...input, verificationReference: "", ownerContactVerified: false },
        noEvidence.repository,
      ),
    ).rejects.toMatchObject({ reason: "verification_required" });
    const nonOwner = makeRepository();
    nonOwner.state.target = { ...target, isActiveOwnerAdmin: false };
    await expect(
      runCompanyAdminMfaReset(
        { id: "super-1", platformRole: "platform_super_admin" },
        input,
        nonOwner.repository,
      ),
    ).rejects.toMatchObject({ reason: "target_unavailable" });
    expect(noEvidence.state.reset || nonOwner.state.reset).toBe(false);
  });

  it("audits the actor, owner, organization, reason and reference and requires reenrollment", async () => {
    const { repository, state } = makeRepository();
    const result = await runCompanyAdminMfaReset(
      { id: "super-1", platformRole: "platform_super_admin" },
      input,
      repository,
      { correlationId: "request-1" },
    );
    expect(result).toEqual({
      message:
        "MFA reset. The user must enroll a new authenticator before returning to the workspace.",
    });
    expect(state.reset).toBe(true);
    expect(state.audits).toContainEqual(
      expect.objectContaining({
        actorUserId: "super-1",
        targetUserId: "owner-1",
        organizationId: "org-1",
        action: "mfa.company_admin_reset_completed",
        reason: input.reason,
        verificationReference: input.verificationReference,
        correlationId: "request-1",
      }),
    );
  });

  it("clears old factors and recovery codes, revokes sessions, and requires fresh enrollment", async () => {
    vi.mocked(User.updateOne).mockResolvedValueOnce({ modifiedCount: 1 } as never);

    await expect(resetOwnerMfaByUserId("owner-1")).resolves.toBe(true);

    const [filter, update] = vi.mocked(User.updateOne).mock.calls.at(-1) as unknown as [
      Record<string, unknown>,
      {
        $unset?: Record<string, unknown>;
        $set?: Record<string, unknown>;
        $inc?: Record<string, number>;
      },
    ];
    expect(filter.status).toBe("active");
    expect(update.$unset).toEqual(
      expect.objectContaining({
        mfaSecret: 1,
        mfaEnabledAt: 1,
        mfaRecoveryCodeHashes: 1,
      }),
    );
    expect(update.$set?.mfaEnrollmentRequired).toBe(true);
    expect(update.$inc?.sessionVersion).toBe(1);
  });
});
