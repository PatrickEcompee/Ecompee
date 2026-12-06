export const megabyte = 1024 * 1024;

export const allowedUploadTypes = {
  "application/pdf": { extensions: ["pdf"], signatures: [[0x25, 0x50, 0x44, 0x46]] },
  "image/jpeg": { extensions: ["jpg", "jpeg"], signatures: [[0xff, 0xd8, 0xff]] },
  "image/png": {
    extensions: ["png"],
    signatures: [[0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]],
  },
} as const;

export type AllowedUploadType = keyof typeof allowedUploadTypes;

export const uploadTypeOptions = Object.keys(allowedUploadTypes) as AllowedUploadType[];

export const uploadTypeLabels: Record<AllowedUploadType, string> = {
  "application/pdf": "PDF",
  "image/jpeg": "JPG",
  "image/png": "PNG",
};

export const uploadSizeLimitsMb = { min: 1, max: 25 } as const;

export const uploadSizeCeilingBytes = uploadSizeLimitsMb.max * megabyte;

export type UploadRules = { allowedTypes: AllowedUploadType[]; maxFileSizeMb: number };

export const defaultUploadRules: UploadRules = {
  allowedTypes: [...uploadTypeOptions],
  maxFileSizeMb: 10,
};

export function isAllowedUploadType(contentType: string): contentType is AllowedUploadType {
  return Object.hasOwn(allowedUploadTypes, contentType);
}

export function describeUploadTypes(types: readonly AllowedUploadType[]) {
  const labels = uploadTypeOptions
    .filter((type) => types.includes(type))
    .map((type) => uploadTypeLabels[type]);
  return labels.length > 1
    ? `${labels.slice(0, -1).join(", ")} or ${labels[labels.length - 1]}`
    : (labels[0] ?? "");
}

export function uploadAcceptAttribute(types: readonly AllowedUploadType[]) {
  return types
    .flatMap((type) => [...allowedUploadTypes[type].extensions.map((item) => `.${item}`), type])
    .join(",");
}

export function validateUploadDeclaration(
  input: { fileName: string; contentType: string; size: number },
  rules: UploadRules = defaultUploadRules,
): "ok" | "unsupported_type" | "too_large" | "empty" {
  if (!isAllowedUploadType(input.contentType) || !rules.allowedTypes.includes(input.contentType))
    return "unsupported_type";
  const extension = input.fileName.split(".").pop()?.toLowerCase() ?? "";
  const extensions: readonly string[] = allowedUploadTypes[input.contentType].extensions;
  if (!extensions.includes(extension)) return "unsupported_type";
  if (input.size <= 0) return "empty";
  if (input.size > rules.maxFileSizeMb * megabyte) return "too_large";
  return "ok";
}

export function matchesFileSignature(contentType: AllowedUploadType, bytes: Uint8Array): boolean {
  return allowedUploadTypes[contentType].signatures.some(
    (signature) =>
      bytes.length >= signature.length && signature.every((value, index) => bytes[index] === value),
  );
}
