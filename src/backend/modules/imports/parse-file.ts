import "server-only";

import ExcelJS from "exceljs";
import {
  importTemplateColumns,
  maxImportBytes,
  maxImportRows,
  type ImportType,
} from "@/backend/modules/imports/import-types";

export type ParsedImportFile = { headers: string[]; rows: Record<string, string>[] };
type ExcelBuffer = Parameters<ExcelJS.Workbook["xlsx"]["load"]>[0];

export class ImportFileError extends Error {}

export async function parseImportFile(file: File, type: ImportType): Promise<ParsedImportFile> {
  if (!file.size || file.size > maxImportBytes)
    throw new ImportFileError("File must be between 1 byte and 10 MiB.");
  const extension = file.name.toLowerCase().split(".").pop();
  let matrix: string[][];
  if (extension === "csv") {
    matrix = parseCsv(await file.text());
  } else if (extension === "xlsx") {
    matrix = await parseXlsx(Buffer.from(await file.arrayBuffer()) as unknown as ExcelBuffer, type);
  } else {
    throw new ImportFileError("Choose an ECOMPEE CSV or XLSX template file.");
  }
  if (matrix.length < 2)
    throw new ImportFileError("The template must include a header row and at least one data row.");
  if (matrix.length - 1 > maxImportRows)
    throw new ImportFileError("A file can contain at most 5,000 data rows.");
  const headers = matrix[0].map(normalizeHeader);
  if (!headers.length || headers.some((header) => !header))
    throw new ImportFileError("The header row contains an empty column name.");
  if (new Set(headers).size !== headers.length)
    throw new ImportFileError("The header row contains duplicate column names.");
  const expected = importTemplateColumns[type];
  const missing = expected.filter((column) => !headers.includes(column));
  if (missing.length)
    throw new ImportFileError(
      `This file is missing required template columns: ${missing.join(", ")}.`,
    );
  const rows = matrix.slice(1).flatMap((values) => {
    if (values.every((value) => !value.trim())) return [];
    return [
      { ...Object.fromEntries(headers.map((header, index) => [header, values[index] ?? ""])) },
    ];
  });
  if (!rows.length) throw new ImportFileError("The template contains no data rows.");
  if (rows.length > maxImportRows)
    throw new ImportFileError("A file can contain at most 5,000 data rows.");
  return { headers, rows };
}

function normalizeHeader(value: string) {
  return value
    .replace(/^\uFEFF/, "")
    .trim()
    .toLowerCase()
    .replace(/[\s-]+/g, "_");
}

function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let quoted = false;
  for (let index = 0; index < text.length; index += 1) {
    const char = text[index];
    if (quoted) {
      if (char === '"' && text[index + 1] === '"') {
        cell += '"';
        index += 1;
      } else if (char === '"') quoted = false;
      else cell += char;
    } else if (char === '"' && cell === "") quoted = true;
    else if (char === ",") {
      row.push(cell);
      cell = "";
    } else if (char === "\n" || char === "\r") {
      if (char === "\r" && text[index + 1] === "\n") index += 1;
      row.push(cell);
      rows.push(row);
      row = [];
      cell = "";
    } else cell += char;
  }
  if (quoted) throw new ImportFileError("The CSV contains an unclosed quoted value.");
  if (cell || row.length) {
    row.push(cell);
    rows.push(row);
  }
  return rows;
}

async function parseXlsx(buffer: ExcelBuffer, type: ImportType): Promise<string[][]> {
  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.load(buffer);
  if (!workbook.worksheets.length || workbook.worksheets.length > 4)
    throw new ImportFileError("Use an ECOMPEE import workbook with no more than four worksheets.");
  const expected = importTemplateColumns[type];
  const matching: string[][][] = [];
  for (const sheet of workbook.worksheets) {
    const matrix: string[][] = [];
    let exceedsRowLimit = false;
    let dataRowCount = 0;
    sheet.eachRow({ includeEmpty: false }, (row, rowNumber) => {
      const values: string[] = [];
      row.eachCell({ includeEmpty: true }, (cell, columnNumber) => {
        const value = cell.value;
        if (typeof value === "object" && value !== null) {
          if ("formula" in value || "sharedFormula" in value)
            throw new ImportFileError("Formula cells are not accepted in import files.");
          if ("richText" in value && Array.isArray(value.richText))
            values[columnNumber - 1] = value.richText.map((part) => part.text).join("");
          else if ("text" in value && typeof value.text === "string")
            values[columnNumber - 1] = value.text;
          else if ("hyperlink" in value)
            throw new ImportFileError("Hyperlink cells are not accepted in import files.");
          else values[columnNumber - 1] = "";
        } else
          values[columnNumber - 1] = value === null || value === undefined ? "" : String(value);
      });
      const normalizedValues = values.map((value) => value ?? "");
      if (rowNumber > 1 && normalizedValues.some((value) => value.trim())) {
        dataRowCount += 1;
        if (dataRowCount > maxImportRows) {
          exceedsRowLimit = true;
          return;
        }
      }
      matrix[rowNumber - 1] = normalizedValues;
    });
    const rows = matrix.filter((row) => row !== undefined);
    const headers = (rows[0] ?? []).map(normalizeHeader);
    if (expected.every((column) => headers.includes(column))) {
      if (exceedsRowLimit)
        throw new ImportFileError("A file can contain at most 5,000 data rows.");
      matching.push(rows);
    }
  }
  if (matching.length !== 1)
    throw new ImportFileError(
      "Could not identify a single ECOMPEE data worksheet. Keep the provided column headers in one worksheet.",
    );
  return matching[0];
}
