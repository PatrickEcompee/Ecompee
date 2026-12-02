import "server-only";

import { Types } from "mongoose";
import { requireSession } from "@/backend/auth/session";
import { authorizeCurrentTenantAccess } from "@/backend/security/tenant-access";
import * as importsRepository from "@/backend/modules/imports/repository";
import { parseImportFile } from "@/backend/modules/imports/parse-file";
import type { ImportType } from "@/backend/modules/imports/import-types";
import {
  subcontractorInputSchema,
  workerInputSchema,
  requirementSchema,
} from "@/backend/modules/records/validation";
import { listRequirementTemplates } from "@/backend/modules/compliance/service";
import { z } from "zod";

const staffRowSchema = z.object({
  name: z.string().trim().min(1).max(120),
  email: z.email().trim().toLowerCase().max(254),
  role: z.enum(["contractor_admin", "contractor_reviewer"]),
});

type RowError = { row: number; message: string };
type RowDuplicate = { row: number; reason: string };
type ImportRow = Record<string, unknown> & { rowNumber: number };

export async function previewImport(organizationId: string, type: ImportType, file: File) {
  const access = await authorizeCurrentTenantAccess(organizationId, "organization:manage");
  if (!access.allowed) return access;
  const auth = await requireSession();
  if (!auth.authenticated) return { allowed: false as const, reason: "unauthenticated" as const };

  const parsedFile = await parseImportFile(file, type);
  const rows = parsedFile.rows;
  const errors: RowError[] = [];
  const duplicates: RowDuplicate[] = [];
  const validated: ImportRow[] = [];
  const seen = new Set<string>();
  const tenantId = new Types.ObjectId(access.organizationId);

  const subcontractors = await importsRepository.findSubcontractorsForImport(tenantId);
  const companyByName = new Map(subcontractors.map((item) => [item.normalizedName, item]));
  if (type === "subcontractors") {
    for (const [index, row] of rows.entries()) {
      const result = subcontractorInputSchema.safeParse({
        name: row.company_name,
        trade: row.trade,
        contact: row.primary_contact,
        email: row.email,
        phone: row.phone,
        address: row.address,
        notes: row.notes,
      });
      if (!result.success) {
        errors.push({ row: index + 2, message: formatIssue(result.error.issues[0]?.message) });
        continue;
      }
      const key = normalize(result.data.name);
      if (companyByName.has(key) || seen.has(key)) {
        duplicates.push({
          row: index + 2,
          reason: "Company name already exists; existing record was left unchanged.",
        });
        continue;
      }
      seen.add(key);
      validated.push({ rowNumber: index + 2, ...result.data, normalizedName: key });
    }
  }

  if (type === "workers") {
    const existingWorkers = await importsRepository.findWorkersForImport(tenantId);
    const existingWorkerKeys = new Set(
      existingWorkers.map((item) => `${String(item.subcontractorId)}:${item.normalizedName}`),
    );
    for (const [index, row] of rows.entries()) {
      const companyName = normalize(String(row.subcontractor_name ?? ""));
      const company = companyByName.get(companyName);
      if (!company || company.status !== "active") {
        errors.push({ row: index + 2, message: "Choose an existing active subcontractor name." });
        continue;
      }
      const result = workerInputSchema.safeParse({
        subcontractorId: company._id.toString(),
        name: row.worker_name,
        trade: row.trade,
        role: row.role,
      });
      if (!result.success) {
        errors.push({ row: index + 2, message: formatIssue(result.error.issues[0]?.message) });
        continue;
      }
      const key = `${company._id.toString()}:${normalize(result.data.name)}`;
      if (existingWorkerKeys.has(key) || seen.has(key)) {
        duplicates.push({
          row: index + 2,
          reason:
            "Worker already exists for this subcontractor; existing record was left unchanged.",
        });
        continue;
      }
      seen.add(key);
      validated.push({
        rowNumber: index + 2,
        ...result.data,
        normalizedName: normalize(result.data.name),
      });
    }
  }

  if (type === "requirements") {
    await listRequirementTemplates(access.organizationId);
    const templates = await importsRepository.findRequirementTemplatesForImport(tenantId);
    const current = new Set(
      templates.flatMap((template) =>
        template.requirements.map((item) => `${template.normalizedTrade}:${normalize(item.name)}`),
      ),
    );
    for (const [index, row] of rows.entries()) {
      const trade = String(row.trade ?? "").trim();
      const name = String(row.document_name ?? "").trim();
      const noExpiry = parseBoolean(row.no_expiry);
      const renewalMonths = row.renewal_months === "" ? undefined : Number(row.renewal_months);
      if (noExpiry === null) {
        errors.push({ row: index + 2, message: "no_expiry must be true/false, yes/no, or 1/0." });
        continue;
      }
      const result = requirementSchema.safeParse({
        name,
        type: row.document_type,
        scope: row.evidence_scope || "company",
        noExpiry,
        ...(renewalMonths === undefined ? {} : { renewalMonths }),
      });
      if (!trade || trade.length > 80) {
        errors.push({ row: index + 2, message: "Enter a trade name up to 80 characters." });
        continue;
      }
      if (!result.success) {
        errors.push({ row: index + 2, message: formatIssue(result.error.issues[0]?.message) });
        continue;
      }
      const key = `${normalize(trade)}:${normalize(result.data.name)}`;
      if (current.has(key) || seen.has(key)) {
        duplicates.push({
          row: index + 2,
          reason:
            "Requirement already exists for this trade; existing template was left unchanged.",
        });
        continue;
      }
      seen.add(key);
      validated.push({
        rowNumber: index + 2,
        trade,
        normalizedTrade: normalize(trade),
        ...result.data,
        normalizedName: normalize(result.data.name),
      });
    }
  }

  if (type === "staff") {
    const existingEmails = new Set(
      (await importsRepository.findExistingStaffEmails(tenantId)).map((email) =>
        email.toLowerCase(),
      ),
    );
    for (const [index, row] of rows.entries()) {
      const result = staffRowSchema.safeParse({
        name: row.full_name,
        email: row.email,
        role: row.role,
      });
      if (!result.success) {
        errors.push({ row: index + 2, message: formatIssue(result.error.issues[0]?.message) });
        continue;
      }
      const key = result.data.email.toLowerCase();
      if (existingEmails.has(key) || seen.has(key)) {
        duplicates.push({
          row: index + 2,
          reason:
            "Staff account or invitation already exists in this workspace; no invitation was sent.",
        });
        continue;
      }
      seen.add(key);
      validated.push({ rowNumber: index + 2, ...result.data });
    }
  }

  const status = errors.length ? "blocked" : "ready";
  const filename =
    file.name
      .split(/[\\/]/)
      .pop()
      ?.replace(/[\r\n"]/g, "")
      .slice(0, 255) || "import";
  const job = await importsRepository.createImportJob({
    organizationId: tenantId,
    createdBy: auth.user.id,
    type,
    filename,
    status,
    rowCount: rows.length,
    rows: validated,
    errors,
    duplicates,
    expiresAt: new Date(Date.now() + 24 * 60 * 60_000),
  });
  await importsRepository.createImportAuditEvent({
    organizationId: tenantId,
    actorId: auth.user.id,
    importJobId: job._id,
    action: "previewed",
    type,
    summary: {
      rowCount: rows.length,
      valid: validated.length,
      errors: errors.length,
      duplicates: duplicates.length,
    },
  });
  return {
    allowed: true as const,
    preview: {
      id: job.id,
      type,
      filename,
      status,
      rowCount: rows.length,
      validRows: validated.length,
      errorRows: errors,
      duplicateRows: duplicates,
      previewRows: validated.slice(0, 20),
      expiresAt: job.expiresAt,
    },
  };
}

export async function listImports(organizationId: string) {
  const access = await authorizeCurrentTenantAccess(organizationId, "organization:manage");
  if (!access.allowed) return access;
  const auth = await requireSession();
  if (!auth.authenticated) return { allowed: false as const, reason: "unauthenticated" as const };
  const [imports, audit] = await Promise.all([
    importsRepository.listImportJobs(access.organizationId),
    importsRepository.listImportAuditEvents(access.organizationId),
  ]);
  return {
    allowed: true as const,
    imports,
    audit,
  };
}

export async function confirmImport(organizationId: string, importJobId: string) {
  const access = await authorizeCurrentTenantAccess(organizationId, "organization:manage");
  if (!access.allowed) return access;
  const auth = await requireSession();
  if (!auth.authenticated) return { allowed: false as const, reason: "unauthenticated" as const };
  if (!Types.ObjectId.isValid(importJobId))
    return { allowed: false as const, reason: "not_found" as const };
  const job = await importsRepository.findImportJob(access.organizationId, importJobId);
  if (!job) return { allowed: false as const, reason: "not_found" as const };
  if (job.status === "completed")
    return { allowed: true as const, result: job.result, alreadyCompleted: true };
  if (job.status !== "ready" || job.expiresAt <= new Date())
    return { allowed: false as const, reason: "not_ready" as const };

  if (job.type === "staff") {
    const { inviteStaff } = await import("@/backend/auth/invitations");
    const sent: number[] = [];
    const failed: { row: number; reason: string }[] = [];
    for (const row of job.rows as ImportRow[]) {
      try {
        const invitation = await inviteStaff(
          access.organizationId,
          String(row.email),
          row.role as "contractor_admin" | "contractor_reviewer",
        );
        if (invitation.allowed) sent.push(row.rowNumber);
        else
          failed.push({
            row: row.rowNumber,
            reason: "Invitation could not be created; review the workspace invitation state.",
          });
      } catch {
        failed.push({
          row: row.rowNumber,
          reason: "Invitation could not be sent. Check email configuration and retry manually.",
        });
      }
    }
    const result = {
      type: job.type,
      imported: sent.length,
      skipped: job.duplicates.length,
      failed,
    };
    job.status = "completed";
    job.confirmedBy = new Types.ObjectId(auth.user.id);
    job.result = result;
    await importsRepository.completeStaffImport(access.organizationId, auth.user.id, job, result);
    return { allowed: true as const, result, alreadyCompleted: false };
  }

  return importsRepository.withImportTransaction(
    access.organizationId,
    auth.user.id,
    async (repository) => {
      const current = await repository.findImportJob(job._id, access.organizationId).exec();
      if (!current || current.status !== "ready" || current.expiresAt <= new Date())
        throw new Error("Import preview is no longer ready.");
      const rows = current.rows as ImportRow[];
      if (current.type === "subcontractors") {
        await repository.insertSubcontractors(rows, access.organizationId, auth.user.id);
      } else if (current.type === "workers") {
        await repository.insertWorkers(rows, access.organizationId, auth.user.id);
      } else if (current.type === "requirements") {
        const requirementRows = rows as unknown as Array<{
          trade: string;
          normalizedTrade: string;
          name: string;
          type: "Insurance" | "Training" | "Qualification" | "Other record";
          scope: "company" | "worker";
          noExpiry: boolean;
          renewalMonths?: number;
        }>;
        const groups = new Map<string, typeof requirementRows>();
        for (const row of requirementRows)
          groups.set(row.normalizedTrade, [...(groups.get(row.normalizedTrade) ?? []), row]);
        for (const [normalizedTrade, items] of groups) {
          const template = await repository
            .findRequirementTemplate(access.organizationId, normalizedTrade)
            .exec();
          if (!template)
            await repository.createRequirementTemplate({
              organizationId: access.organizationId,
              trade: items[0].trade,
              normalizedTrade,
              requirements: items.map((row) => ({
                name: row.name,
                type: row.type,
                scope: row.scope,
                noExpiry: row.noExpiry,
                ...(row.renewalMonths === undefined ? {} : { renewalMonths: row.renewalMonths }),
              })),
              isStarter: false,
              updatedBy: auth.user.id,
            });
          else {
            template.requirements.push(
              ...items.map((row) => ({
                name: row.name,
                type: row.type,
                scope: row.scope,
                noExpiry: row.noExpiry,
                ...(row.renewalMonths === undefined ? {} : { renewalMonths: row.renewalMonths }),
              })),
            );
            await repository.saveRequirementTemplate(template, auth.user.id);
          }
        }
      }
      const result = {
        type: current.type,
        imported: rows.length,
        skipped: current.duplicates.length,
        failed: [],
      };
      await repository.completeImportJob(current, auth.user.id, result);
      return { allowed: true as const, result, alreadyCompleted: false };
    },
  );
}

function normalize(value: string) {
  return value.normalize("NFKC").trim().replace(/\s+/g, " ").toLowerCase();
}

function parseBoolean(value: string): boolean | null {
  const normalized = value.trim().toLowerCase();
  if (["true", "yes", "1"].includes(normalized)) return true;
  if (["false", "no", "0"].includes(normalized)) return false;
  return null;
}

function formatIssue(message?: string) {
  if (!message) return "Enter a valid value.";
  return message.replace(/^Invalid input:?\s*/i, "Enter a valid value. ");
}
