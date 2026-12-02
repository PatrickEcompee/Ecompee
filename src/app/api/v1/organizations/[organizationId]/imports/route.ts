import { z } from "zod";
import {
  authorizeCurrentTenantAccess,
  tenantAccessErrorResponse,
} from "@/backend/security/tenant-access";
import {
  importTypes,
  maxImportBytes,
  type ImportType,
} from "@/backend/modules/imports/import-types";
import { ImportFileError } from "@/backend/modules/imports/parse-file";
import { listImports, previewImport } from "@/backend/modules/imports/service";
import { apiError, apiSuccess } from "@/backend/utils/api-response";

const typeSchema = z.enum(importTypes);

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ organizationId: string }> },
) {
  const { organizationId } = await params;
  try {
    const result = await listImports(organizationId);
    if (!result.allowed) return tenantAccessErrorResponse(result)!;
    return apiSuccess({ imports: result.imports, audit: result.audit });
  } catch {
    return apiError("SERVICE_UNAVAILABLE", "Import history could not be loaded.", 503);
  }
}

export async function POST(
  request: Request,
  { params }: { params: Promise<{ organizationId: string }> },
) {
  const { organizationId } = await params;
  const access = await authorizeCurrentTenantAccess(organizationId, "organization:manage");
  if (!access.allowed) return tenantAccessErrorResponse(access)!;
  const contentLength = Number(request.headers.get("content-length") ?? 0);
  if (contentLength > maxImportBytes + 256 * 1024)
    return apiError("VALIDATION_ERROR", "File must be no larger than 10 MiB.", 413);
  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return apiError("VALIDATION_ERROR", "Upload a valid ECOMPEE template file.", 400);
  }
  const type = typeSchema.safeParse(form.get("type"));
  const file = form.get("file");
  if (!type.success || !(file instanceof File))
    return apiError("VALIDATION_ERROR", "Choose an import type and template file.", 400);
  try {
    const result = await previewImport(organizationId, type.data as ImportType, file);
    if (!result.allowed) return tenantAccessErrorResponse(result)!;
    return apiSuccess({ preview: result.preview }, 201);
  } catch (error) {
    if (error instanceof ImportFileError) return apiError("VALIDATION_ERROR", error.message, 400);
    return apiError("SERVICE_UNAVAILABLE", "Import preview could not be prepared.", 503);
  }
}
