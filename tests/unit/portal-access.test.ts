import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("@/backend/modules/portal/repository", () => ({
  findActiveSubcontractor: vi.fn(),
  findActiveOrganization: vi.fn(),
  findAccess: vi.fn(),
  findOpenInvite: vi.fn(),
  saveInvite: vi.fn(),
  deleteInvite: vi.fn(),
  activateInvite: vi.fn(),
  disableAccess: vi.fn(),
  enableAccess: vi.fn(),
  findActiveAccessForUser: vi.fn(),
  findUserByEmail: vi.fn(),
  createPortalUser: vi.fn(),
  isWorkspaceMember: vi.fn(),
}));
vi.mock("@/backend/security/tenant-access", () => ({ authorizeCurrentTenantAccess: vi.fn() }));
vi.mock("@/backend/auth/session", () => ({ requireSession: vi.fn() }));
vi.mock("@/backend/integrations/email/mailer", () => ({ sendTransactionalEmail: vi.fn() }));
vi.mock("@/backend/modules/audit/service", () => ({ recordAuditEvent: vi.fn() }));
vi.mock("@/backend/security/passwords", () => ({ hashPassword: vi.fn(async () => "hash") }));
vi.mock("@/config/env", () => ({
  getServerEnv: () => ({
    APP_URL: "http://localhost:3000",
    NODE_ENV: "test",
    RESEND_API_KEY: "test",
    RESEND_FROM_EMAIL: "no-reply@example.test",
  }),
}));

import * as repository from "@/backend/modules/portal/repository";
import { authorizeCurrentTenantAccess } from "@/backend/security/tenant-access";
import { requireSession } from "@/backend/auth/session";
import { sendTransactionalEmail } from "@/backend/integrations/email/mailer";
import {
  acceptPortalInvitation,
  invitePortalUser,
  listCurrentPortals,
} from "@/backend/modules/portal/service";

const organizationId = "a".repeat(24);
const subcontractorId = "b".repeat(24);
const invite = {
  _id: "c".repeat(24),
  organizationId,
  subcontractorId,
  email: "sub@example.test",
};

beforeEach(() => {
  vi.resetAllMocks();
  vi.mocked(authorizeCurrentTenantAccess).mockResolvedValue({
    allowed: true,
    organizationId,
    role: "contractor_admin",
    isOwner: true,
    ownerUserId: "owner",
  });
  vi.mocked(requireSession).mockResolvedValue({
    authenticated: true,
    user: { id: "owner", name: "Owner" },
  } as never);
  vi.mocked(repository.findActiveSubcontractor).mockResolvedValue({
    name: "Sub Ltd",
    email: "sub@example.test",
    notes: "internal",
  } as never);
  vi.mocked(repository.findActiveOrganization).mockResolvedValue({ name: "Main Co" } as never);
});

describe("subcontractor portal access", () => {
  it("does not invite without permission to manage the workspace", async () => {
    vi.mocked(authorizeCurrentTenantAccess).mockResolvedValue({
      allowed: false,
      reason: "forbidden",
    });
    await expect(invitePortalUser(organizationId, subcontractorId)).resolves.toMatchObject({
      allowed: false,
    });
    expect(repository.saveInvite).not.toHaveBeenCalled();
    expect(sendTransactionalEmail).not.toHaveBeenCalled();
  });

  it("does not invite a subcontractor that is not in the workspace", async () => {
    vi.mocked(repository.findActiveSubcontractor).mockResolvedValue(null);
    await expect(invitePortalUser(organizationId, subcontractorId)).resolves.toEqual({
      allowed: false,
      reason: "not_found",
    });
    expect(repository.findActiveSubcontractor).toHaveBeenCalledWith(
      organizationId,
      subcontractorId,
    );
    expect(sendTransactionalEmail).not.toHaveBeenCalled();
  });

  it("does not turn a workspace member into a portal user", async () => {
    vi.mocked(repository.findUserByEmail).mockResolvedValue({ _id: "member" } as never);
    vi.mocked(repository.isWorkspaceMember).mockResolvedValue(true);
    await expect(invitePortalUser(organizationId, subcontractorId)).resolves.toEqual({
      allowed: false,
      reason: "email_in_use",
    });
  });

  it("removes the invitation when the email cannot be sent", async () => {
    vi.mocked(sendTransactionalEmail).mockRejectedValue(new Error("down"));
    await expect(invitePortalUser(organizationId, subcontractorId)).rejects.toThrow("down");
    expect(repository.deleteInvite).toHaveBeenCalled();
  });

  it("will not attach an existing account unless it is signed in", async () => {
    vi.mocked(repository.findOpenInvite).mockResolvedValue(invite as never);
    vi.mocked(repository.findUserByEmail).mockResolvedValue({
      _id: "existing",
      status: "active",
    } as never);
    await expect(
      acceptPortalInvitation("hash", "Someone", "a-long-password-1", null),
    ).resolves.toBe(false);
    expect(repository.activateInvite).not.toHaveBeenCalled();
  });

  it("creates the account and activates the invitation", async () => {
    vi.mocked(repository.findOpenInvite).mockResolvedValue(invite as never);
    vi.mocked(repository.createPortalUser).mockResolvedValue({ _id: "new-user" } as never);
    vi.mocked(repository.activateInvite).mockResolvedValue({ modifiedCount: 1 } as never);
    await expect(
      acceptPortalInvitation("hash", "Sub Person", "A-long-password-123", null),
    ).resolves.toEqual({ email: "sub@example.test", sessionMatchesInvite: false });
    expect(repository.activateInvite).toHaveBeenCalledWith(invite._id, "hash", "new-user");
  });

  it("shows only the user's own records and never the contractor's notes", async () => {
    vi.mocked(repository.findActiveAccessForUser).mockResolvedValue([invite] as never);
    const result = await listCurrentPortals();
    expect(repository.findActiveAccessForUser).toHaveBeenCalledWith("owner");
    expect(result.authenticated && result.portals).toHaveLength(1);
    expect(JSON.stringify(result)).not.toContain("internal");
  });
});
