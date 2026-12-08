import "server-only";

import { Organization } from "@/backend/modules/organizations/models/organization";
import { OrganizationMembership } from "@/backend/modules/organizations/models/membership";
import { Subcontractor } from "@/backend/modules/subcontractors/model";
import { User } from "@/backend/modules/users/models/user";
import { PortalAccess } from "./model";

export const findActiveSubcontractor = (organizationId: string, subcontractorId: string) =>
  Subcontractor.findOne({ _id: subcontractorId, organizationId, status: "active" })
    .select("name contact email phone address")
    .lean()
    .exec();

export const findActiveOrganization = (organizationId: string) =>
  Organization.findOne({ _id: organizationId, status: "active" }).select("name").lean().exec();

export const findAccess = (organizationId: string, subcontractorId: string) =>
  PortalAccess.findOne({ organizationId, subcontractorId }).lean().exec();

export const findOpenInvite = (tokenHash: string, now: Date) =>
  PortalAccess.findOne({ tokenHash, status: "invited", expiresAt: { $gt: now } })
    .lean()
    .exec();

export const saveInvite = (
  organizationId: string,
  subcontractorId: string,
  values: { email: string; tokenHash: string; expiresAt: Date; invitedBy: string },
) =>
  PortalAccess.updateOne(
    { organizationId, subcontractorId, status: { $ne: "active" } },
    { $set: { ...values, status: "invited" }, $unset: { userId: 1 } },
    { upsert: true, runValidators: true },
  ).exec();

export const deleteInvite = (tokenHash: string) =>
  PortalAccess.deleteOne({ tokenHash, status: "invited" }).exec();

export const activateInvite = (id: string, tokenHash: string, userId: string) =>
  PortalAccess.updateOne(
    { _id: id, tokenHash, status: "invited" },
    { $set: { userId, status: "active" }, $unset: { tokenHash: 1, expiresAt: 1 } },
  ).exec();

export const disableAccess = (organizationId: string, subcontractorId: string) =>
  PortalAccess.updateOne(
    { organizationId, subcontractorId, status: { $ne: "disabled" } },
    { $set: { status: "disabled" }, $unset: { tokenHash: 1, expiresAt: 1 } },
  ).exec();

export const enableAccess = (organizationId: string, subcontractorId: string) =>
  PortalAccess.updateOne(
    { organizationId, subcontractorId, status: "disabled", userId: { $exists: true } },
    { $set: { status: "active" } },
  ).exec();

export const hasActiveAccess = async (userId: string) =>
  Boolean(await PortalAccess.exists({ userId, status: "active" }));

export const findActiveAccessForUser = (userId: string) =>
  PortalAccess.find({ userId, status: "active" })
    .select("organizationId subcontractorId")
    .sort({ createdAt: 1 })
    .lean()
    .exec();

export const findUserByEmail = (email: string) =>
  User.findOne({ email }).select("_id status platformRole").lean().exec();

export const createPortalUser = (values: { email: string; name: string; passwordHash: string }) =>
  User.create({ ...values, status: "active", sessionVersion: 0, platformRole: null });

export const isWorkspaceMember = async (organizationId: string, userId: string) =>
  Boolean(await OrganizationMembership.exists({ organizationId, userId }));
