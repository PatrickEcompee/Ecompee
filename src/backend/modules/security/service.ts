import "server-only";

import { randomUUID } from "node:crypto";
import {
  findOwnerCompanyAdminByEmail,
  resetOwnerMfaByUserId,
  writeSecurityAuditEvent,
} from "@/backend/modules/security/repository";

export type MfaResetActor = { id: string; platformRole: "platform_super_admin" | null } | null;
export type MfaResetInput = {
  email: string;
  verificationReference: string;
  reason: string;
  ownerContactVerified: boolean;
};
export type MfaResetTarget = {
  userId: string;
  organizationId: string;
  email: string;
  isActiveOwnerAdmin: boolean;
  hasMfaState: boolean;
};

export interface MfaResetRepository {
  findOwnerCompanyAdminByEmail(email: string): Promise<MfaResetTarget | null>;
  resetOwnerMfa(userId: string): Promise<boolean>;
  writeAudit(input: {
    actorUserId: string;
    targetUserId: string;
    organizationId: string;
    action: string;
    reason: string;
    verificationReference: string;
    correlationId: string;
  }): Promise<void>;
}

export class MfaResetError extends Error {
  constructor(
    public readonly reason:
      | "unauthenticated"
      | "forbidden"
      | "verification_required"
      | "target_unavailable"
      | "reset_conflict",
  ) {
    super("The MFA recovery operation could not be completed.");
  }
}

const defaultRepository: MfaResetRepository = {
  findOwnerCompanyAdminByEmail: findOwnerCompanyAdminByEmail,
  resetOwnerMfa: resetOwnerMfaByUserId,
  writeAudit: writeSecurityAuditEvent,
};

export async function runCompanyAdminMfaReset(
  actor: MfaResetActor,
  input: MfaResetInput,
  repository: MfaResetRepository = defaultRepository,
  options: { correlationId?: string } = {},
) {
  if (!actor) throw new MfaResetError("unauthenticated");
  if (actor.platformRole !== "platform_super_admin") throw new MfaResetError("forbidden");
  if (
    input.ownerContactVerified !== true ||
    input.verificationReference.trim().length < 4 ||
    input.reason.trim().length < 10
  ) {
    throw new MfaResetError("verification_required");
  }

  const target = await repository.findOwnerCompanyAdminByEmail(input.email.trim().toLowerCase());
  if (!target?.isActiveOwnerAdmin || !target.hasMfaState) {
    throw new MfaResetError("target_unavailable");
  }

  const correlationId = options.correlationId ?? randomUUID();
  const audit = {
    actorUserId: actor.id,
    targetUserId: target.userId,
    organizationId: target.organizationId,
    reason: input.reason.trim(),
    verificationReference: input.verificationReference.trim(),
    correlationId,
  };
  await repository.writeAudit({ ...audit, action: "mfa.company_admin_reset_authorized" });
  if (!(await repository.resetOwnerMfa(target.userId))) {
    throw new MfaResetError("reset_conflict");
  }
  await repository.writeAudit({ ...audit, action: "mfa.company_admin_reset_completed" });
  return {
    message:
      "MFA reset. The user must enroll a new authenticator before returning to the workspace.",
  };
}
