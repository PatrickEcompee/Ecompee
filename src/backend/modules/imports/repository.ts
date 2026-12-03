import "server-only";

import mongoose, { Types } from "mongoose";
import { Invitation } from "@/backend/modules/organizations/models/invitation";
import { OrganizationMembership } from "@/backend/modules/organizations/models/membership";
import { Subcontractor } from "@/backend/modules/subcontractors/model";
import { Worker } from "@/backend/modules/workers/model";
import { RequirementTemplate } from "@/backend/modules/compliance/model";
import { User } from "@/backend/modules/users/models/user";
import { ImportJob } from "@/backend/modules/imports/models/import-job";
import { ImportAuditEvent } from "@/backend/modules/imports/models/import-audit-event";
import type { Industry } from "@/shared/validations/industry";

export const findSubcontractorsForImport = (organizationId: Types.ObjectId) =>
  Subcontractor.find({ organizationId }).select("_id name normalizedName status").lean().exec();

export const findWorkersForImport = (organizationId: Types.ObjectId) =>
  Worker.find({ organizationId }).select("normalizedName subcontractorId").lean().exec();

export const findRequirementTemplatesForImport = (organizationId: Types.ObjectId) =>
  RequirementTemplate.find({ organizationId })
    .select("industry requirements.name")
    .lean()
    .exec();

export async function findExistingStaffEmails(organizationId: Types.ObjectId) {
  const memberships = await OrganizationMembership.find({ organizationId })
    .select("userId")
    .lean()
    .exec();
  const users = await User.find({ _id: { $in: memberships.map(({ userId }) => userId) } })
    .select("email")
    .lean()
    .exec();
  const activeInvites = await Invitation.find({ organizationId, expiresAt: { $gt: new Date() } })
    .select("email")
    .lean()
    .exec();
  return [...users.map(({ email }) => email), ...activeInvites.map(({ email }) => email)];
}

export const createImportJob = (values: Record<string, unknown>) => ImportJob.create(values);
export const createImportAuditEvent = (values: Record<string, unknown>) =>
  ImportAuditEvent.create(values);

export const findImportJob = (organizationId: string, importJobId: string) =>
  ImportJob.findOne({ _id: importJobId, organizationId }).exec();

export async function listImportJobs(organizationId: string) {
  const jobs = await ImportJob.find({ organizationId })
    .select("type filename status rowCount result createdAt expiresAt")
    .sort({ createdAt: -1 })
    .limit(50)
    .lean()
    .exec();
  return jobs.map((job) => ({
    id: job._id.toString(),
    type: job.type,
    filename: job.filename,
    status: job.status,
    rowCount: job.rowCount,
    result: job.result,
    createdAt: job.createdAt,
    expiresAt: job.expiresAt,
  }));
}

export async function listImportAuditEvents(organizationId: string) {
  const events = await ImportAuditEvent.find({ organizationId })
    .sort({ createdAt: -1 })
    .limit(50)
    .populate("actorId", "name email")
    .lean()
    .exec();
  return events.map((event) => {
    const actor = event.actorId as unknown as { name?: string; email?: string };
    return {
      id: event._id.toString(),
      importId: event.importJobId.toString(),
      actor: actor?.name || actor?.email || "Workspace member",
      type: event.type,
      action: event.action,
      summary: event.summary as Record<string, unknown>,
      createdAt: event.createdAt,
    };
  });
}

export async function completeStaffImport(
  organizationId: string,
  actorId: string,
  job: NonNullable<Awaited<ReturnType<typeof findImportJob>>>,
  result: Record<string, unknown>,
) {
  job.status = "completed";
  job.confirmedBy = new Types.ObjectId(actorId);
  job.result = result;
  await job.save();
  await createImportAuditEvent({
    organizationId,
    actorId,
    importJobId: job._id,
    action: "confirmed",
    type: job.type,
    summary: result,
  });
}

type TransactionOperations = {
  findImportJob(
    importJobId: Types.ObjectId,
    organizationId: string,
  ): ReturnType<typeof ImportJob.findOne>;
  insertSubcontractors(
    rows: Record<string, unknown>[],
    organizationId: string,
    actorId: string,
  ): Promise<unknown>;
  insertWorkers(
    rows: Record<string, unknown>[],
    organizationId: string,
    actorId: string,
  ): Promise<unknown>;
  findRequirementTemplate(
    organizationId: string,
    industry: Industry,
  ): ReturnType<typeof RequirementTemplate.findOne>;
  createRequirementTemplate(values: Record<string, unknown>): Promise<unknown>;
  saveRequirementTemplate(
    template: Awaited<ReturnType<typeof RequirementTemplate.findOne>>,
    actorId: string,
  ): Promise<void>;
  completeImportJob(
    job: NonNullable<Awaited<ReturnType<typeof ImportJob.findOne>>>,
    actorId: string,
    result: Record<string, unknown>,
  ): Promise<void>;
};

export async function withImportTransaction<T>(
  organizationId: string,
  actorId: string,
  run: (operations: TransactionOperations) => Promise<T>,
): Promise<T> {
  const session = await mongoose.startSession();
  try {
    let value!: T;
    await session.withTransaction(async () => {
      const operations: TransactionOperations = {
        findImportJob: (importJobId, tenantId) =>
          ImportJob.findOne({ _id: importJobId, organizationId: tenantId }).session(session),
        insertSubcontractors: async (rows, tenantId, userId) =>
          Subcontractor.insertMany(
            rows.map((row) => ({
              organizationId: tenantId,
              name: row.name,
              normalizedName: row.normalizedName,
              industry: row.industry,
              contact: row.contact,
              email: row.email,
              phone: row.phone,
              address: row.address,
              notes: row.notes,
              status: "active",
              createdBy: userId,
              updatedBy: userId,
            })),
            { session, ordered: true },
          ),
        insertWorkers: async (rows, tenantId, userId) =>
          Worker.insertMany(
            rows.map((row) => ({
              organizationId: tenantId,
              subcontractorId: row.subcontractorId,
              name: row.name,
              normalizedName: row.normalizedName,
              industry: row.industry,
              role: row.role,
              status: "active",
              createdBy: userId,
              updatedBy: userId,
            })),
            { session, ordered: true },
          ),
        findRequirementTemplate: (tenantId, industry) =>
          RequirementTemplate.findOne({ organizationId: tenantId, industry }).session(session),
        createRequirementTemplate: async (values) =>
          RequirementTemplate.create([values], { session }),
        saveRequirementTemplate: async (template, userId) => {
          if (!template) return;
          template.isStarter = false;
          template.updatedBy = new Types.ObjectId(userId);
          await template.save({ session });
        },
        completeImportJob: async (job, userId, result) => {
          job.status = "completed";
          job.confirmedBy = new Types.ObjectId(userId);
          job.result = result;
          await job.save({ session });
          await ImportAuditEvent.create(
            [
              {
                organizationId,
                actorId: userId,
                importJobId: job._id,
                action: "confirmed",
                type: job.type,
                summary: result,
              },
            ],
            { session },
          );
        },
      };
      value = await run(operations);
    });
    return value;
  } finally {
    await session.endSession();
  }
}
