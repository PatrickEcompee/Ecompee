import "server-only";

import { Types } from "mongoose";
import { authorizePlatformSuperAdmin } from "@/backend/security/platform-access";
import {
  auditActions,
  auditRanges,
  type AuditAction,
  type AuditActorType,
  type AuditCategory,
  type AuditRange,
  type AuditTargetType,
} from "@/shared/constants/audit";
import * as repository from "./repository";

export type AuditEventInput = {
  action: AuditAction;
  actorType: AuditActorType;
  actorUserId?: string | null;
  organizationId?: string | null;
  targetType: AuditTargetType;
  targetId?: string | Types.ObjectId | null;
  occurredAt?: Date;
};

const objectId = (value: string | Types.ObjectId | null | undefined) =>
  value && Types.ObjectId.isValid(value) ? new Types.ObjectId(value) : undefined;

export async function recordAuditEvent(event: AuditEventInput) {
  try {
    const organizationId = objectId(event.organizationId);
    const actorUserId = objectId(event.actorUserId);
    const targetId = objectId(event.targetId);
    await repository.createAuditEvent({
      action: event.action,
      actorType: event.actorType,
      targetType: event.targetType,
      occurredAt: event.occurredAt ?? new Date(),
      ...(organizationId ? { organizationId } : {}),
      ...(actorUserId ? { actorUserId } : {}),
      ...(targetId ? { targetId } : {}),
    });
    return true;
  } catch {
    return false;
  }
}

const auditLogLimit = 500;
const dayMs = 24 * 60 * 60 * 1000;

export type AuditLogRow = {
  id: string;
  occurredAt: string;
  action: AuditAction;
  category: AuditCategory;
  actorName: string;
  organizationName: string | null;
  targetType: AuditTargetType;
};

export async function listAuditLog(range: AuditRange, now = new Date()) {
  const access = await authorizePlatformSuperAdmin();
  if (!access.allowed) return access;
  const days = auditRanges[range];
  const since = days === null ? null : new Date(now.getTime() - days * dayMs);
  const [events, total] = await Promise.all([
    repository.findAuditEvents(since, auditLogLimit),
    repository.countAuditEvents(since),
  ]);
  const organizationIds = [
    ...new Set(
      events.flatMap((event) => (event.organizationId ? [String(event.organizationId)] : [])),
    ),
  ];
  const userIds = [
    ...new Set(events.flatMap((event) => (event.actorUserId ? [String(event.actorUserId)] : []))),
  ];
  const [organizations, users] = await Promise.all([
    organizationIds.length ? repository.findOrganizationNames(organizationIds) : [],
    userIds.length ? repository.findUserNames(userIds) : [],
  ]);
  const organizationNames = new Map(organizations.map((item) => [String(item._id), item.name]));
  const userNames = new Map(users.map((item) => [String(item._id), item.name]));

  const rows: AuditLogRow[] = events.map((event) => {
    const action = event.action as AuditAction;
    return {
      id: String(event._id),
      occurredAt: event.occurredAt.toISOString(),
      action,
      category: auditActions[action].category,
      actorName:
        event.actorType === "upload_link"
          ? "Subcontractor upload link"
          : (userNames.get(String(event.actorUserId)) ?? "Former user"),
      organizationName: event.organizationId
        ? (organizationNames.get(String(event.organizationId)) ?? "Removed workspace")
        : null,
      targetType: event.targetType as AuditTargetType,
    };
  });
  return { allowed: true as const, total, rows };
}
