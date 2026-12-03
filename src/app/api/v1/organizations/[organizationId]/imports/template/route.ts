import ExcelJS from "exceljs";
import {
  authorizeCurrentTenantAccess,
  tenantAccessErrorResponse,
} from "@/backend/security/tenant-access";
import { apiError } from "@/backend/utils/api-response";
import { listIndustries } from "@/backend/modules/compliance/service";
import {
  importTemplateColumns,
  importTypes,
  type ImportType,
} from "@/backend/modules/imports/import-types";

export async function GET(
  request: Request,
  { params }: { params: Promise<{ organizationId: string }> },
) {
  const { organizationId } = await params;
  const access = await authorizeCurrentTenantAccess(organizationId, "organization:manage");
  if (!access.allowed) return tenantAccessErrorResponse(access)!;
  const url = new URL(request.url);
  const type = url.searchParams.get("type");
  const format = url.searchParams.get("format") ?? "xlsx";
  if (!type || !importTypes.includes(type as ImportType) || !["csv", "xlsx"].includes(format)) {
    return apiError("VALIDATION_ERROR", "Choose a valid ECOMPEE template type and format.", 400);
  }
  const columns = importTemplateColumns[type as ImportType];
  if (format === "csv") {
    return new Response(`${columns.join(",")}\r\n`, {
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="ecompee-${type}-template.csv"`,
        "Cache-Control": "private, no-store",
      },
    });
  }
  try {
    const industryResult = await listIndustries(organizationId);
    if (!industryResult.allowed) return tenantAccessErrorResponse(industryResult)!;
    const industryNames = industryResult.industries
      .filter((item) => item.status !== "archived")
      .map((item) => item.label);
    const workbook = new ExcelJS.Workbook();
    const industrySheet = workbook.addWorksheet("IndustryOptions");
    industryNames.forEach((name, index) => industrySheet.getCell(index + 1, 1).value = name);
    industrySheet.state = "hidden";
    workbook.definedNames.add(`IndustryOptions!$A$1:$A$${industryNames.length}`, "IndustryOptions");
    const instructions = workbook.addWorksheet("Instructions");
    const directions: Record<ImportType, string[]> = {
      subcontractors: [
        "One subcontractor per row.",
        "Company names are used to detect duplicates; duplicate rows are skipped and existing records are never overwritten.",
        `Choose one of the configured industries: ${industryNames.join(", ")}. Add a primary contact and valid email address.`,
      ],
      workers: [
        "One worker per row.",
        "The subcontractor_name must exactly match an active subcontractor in this workspace.",
        `Choose one of the configured industries for the worker: ${industryNames.join(", ")}.`,
        "Workers are duplicates by worker name within the linked subcontractor; duplicate rows are skipped.",
      ],
      requirements: [
        "One requirement per row.",
        "Use evidence_scope: company or worker so company records and worker evidence stay separate.",
        `Choose one of the configured industries to link the requirement to its checklist: ${industryNames.join(", ")}.`,
        "Expiry dates and no-expiry status are recorded on each evidence document, not in this template.",
        "Requirement names already in an industry checklist are skipped; existing requirements are never overwritten.",
      ],
      staff: [
        "One staff member per row.",
        "Use contractor_admin or contractor_reviewer in the role column.",
        "Staff are invited through ECOMPEE’s normal email invitation flow. Passwords and sessions are never imported.",
        "An email already in this workspace or on an active invitation is skipped.",
      ],
    };
    instructions.addRow(["ECOMPEE IMPORT TEMPLATE"]);
    instructions.addRow([`Data type: ${type}`]);
    instructions.addRow([
      "Use the Data worksheet. Keep column names unchanged; do not add formulas or attachments.",
    ]);
    instructions.addRow(["Maximum file size: 10 MiB. Maximum data rows: 5,000."]);
    instructions.addRow([
      "Validation errors block confirmation. Review the preview before confirming. Duplicate rows are skipped and reported.",
    ]);
    for (const line of directions[type as ImportType]) instructions.addRow([line]);
    instructions.getColumn(1).width = 110;
    instructions.getRow(1).font = { bold: true, size: 14, color: { argb: "FF70F000" } };
    instructions.eachRow((row) => {
      row.alignment = { vertical: "middle", wrapText: true };
      row.height = 24;
    });
    const worksheet = workbook.addWorksheet("Data");
    worksheet.addRow(columns);
    worksheet.getRow(1).font = { bold: true, color: { argb: "FF061626" } };
    worksheet.getRow(1).fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF70F000" } };
    worksheet.views = [{ state: "frozen", ySplit: 1 }];
    worksheet.columns = columns.map((header) => ({
      header,
      key: header,
      width: Math.min(36, Math.max(18, header.length + 4)),
    }));
    if (type === "requirements") {
      for (let row = 2; row <= 5001; row += 1) {
        worksheet.getCell(row, 1).dataValidation = {
          type: "list",
          allowBlank: false,
          formulae: ["IndustryOptions"],
        };
        worksheet.getCell(row, 3).dataValidation = {
          type: "list",
          allowBlank: false,
          formulae: ['"company,worker"'],
        };
      }
    }
    if (type === "subcontractors" || type === "workers") {
      const industryColumn = type === "subcontractors" ? 2 : 3;
      for (let row = 2; row <= 5001; row += 1)
        worksheet.getCell(row, industryColumn).dataValidation = {
          type: "list",
          allowBlank: false,
          formulae: ["IndustryOptions"],
        };
    }
    if (type === "staff")
      for (let row = 2; row <= 5001; row += 1)
        worksheet.getCell(row, 3).dataValidation = {
          type: "list",
          allowBlank: false,
          formulae: ['"contractor_admin,contractor_reviewer"'],
        };
    const buffer = await workbook.xlsx.writeBuffer();
    return new Response(buffer, {
      headers: {
        "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "Content-Disposition": `attachment; filename="ecompee-${type}-template.xlsx"`,
        "Cache-Control": "private, no-store",
      },
    });
  } catch {
    return apiError("SERVICE_UNAVAILABLE", "The ECOMPEE template could not be generated.", 503);
  }
}
