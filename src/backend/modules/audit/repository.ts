import "server-only";

import { Organization } from "@/backend/modules/organizations/models/organization";
import { User } from "@/backend/modules/users/models/user";
import { AuditEvent } from "./model";

export const createAuditEvent = (values: Record<string, unknown>) => AuditEvent.create(values);

const sinceFilter = (since: Date | null) => (since ? { occurredAt: { $gte: since } } : {});

export const findAuditEvents = (since: Date | null, limit: number) =>
  AuditEvent.find(sinceFilter(since))
    .sort({ occurredAt: -1, _id: -1 })
    .limit(limit)
    .select("organizationId actorType actorUserId action targetType occurredAt")
    .lean()
    .exec();

export const countAuditEvents = (since: Date | null) =>
  AuditEvent.countDocuments(sinceFilter(since)).exec();

export const findOrganizationNames = (ids: string[]) =>
  Organization.find({ _id: { $in: ids } })
    .select("name")
    .lean()
    .exec();

export const findUserNames = (ids: string[]) =>
  User.find({ _id: { $in: ids } })
    .select("name")
    .lean()
    .exec();
