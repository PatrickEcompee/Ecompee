import "server-only";

import {
  DeleteObjectCommand,
  GetObjectCommand,
  HeadObjectCommand,
  PutObjectCommand,
  S3Client,
} from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { getServerEnv } from "@/config/env";

let client: S3Client | undefined;

function getStorage() {
  const env = getServerEnv();
  const { R2_ACCOUNT_ID, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY, R2_BUCKET_NAME } = env;
  if (!R2_ACCOUNT_ID || !R2_ACCESS_KEY_ID || !R2_SECRET_ACCESS_KEY || !R2_BUCKET_NAME) {
    throw new Error("Private document storage is not configured.");
  }
  client ??= new S3Client({
    region: "auto",
    endpoint: env.R2_ENDPOINT ?? `https://${R2_ACCOUNT_ID}.r2.cloudflarestorage.com`,
    credentials: { accessKeyId: R2_ACCESS_KEY_ID, secretAccessKey: R2_SECRET_ACCESS_KEY },
    requestChecksumCalculation: "WHEN_REQUIRED",
    responseChecksumValidation: "WHEN_REQUIRED",
  });
  return { client, bucket: R2_BUCKET_NAME };
}

function objectKey(organizationId: string, documentId: string): string {
  if (
    !/^[a-zA-Z0-9_-]{1,100}$/.test(organizationId) ||
    !/^[a-zA-Z0-9_-]{1,100}$/.test(documentId)
  ) {
    throw new Error("Invalid private document key.");
  }
  return `organizations/${organizationId}/documents/${documentId}`;
}

export async function createPrivateUploadUrl(input: {
  organizationId: string;
  documentId: string;
  contentType: string;
  contentLength?: number;
}): Promise<{ objectKey: string; uploadUrl: string; expiresInSeconds: number }> {
  const storage = getStorage();
  const key = objectKey(input.organizationId, input.documentId);
  const expiresInSeconds = 300;
  const uploadUrl = await getSignedUrl(
    storage.client,
    new PutObjectCommand({
      Bucket: storage.bucket,
      Key: key,
      ContentType: input.contentType,
      ...(input.contentLength ? { ContentLength: input.contentLength } : {}),
    }),
    { expiresIn: expiresInSeconds, signableHeaders: new Set(["content-type", "content-length"]) },
  );
  return { objectKey: key, uploadUrl, expiresInSeconds };
}

function attachmentName(fileName: string) {
  const ascii = fileName.replace(/[^\x20-\x7e]/g, "_").replace(/["\\]/g, "_");
  return `attachment; filename="${ascii}"; filename*=UTF-8''${encodeURIComponent(fileName)}`;
}

export async function createPrivateDownloadUrl(
  organizationId: string,
  documentId: string,
  fileName: string,
): Promise<string> {
  const storage = getStorage();
  return getSignedUrl(
    storage.client,
    new GetObjectCommand({
      Bucket: storage.bucket,
      Key: objectKey(organizationId, documentId),
      ResponseContentDisposition: attachmentName(fileName),
    }),
    { expiresIn: 300 },
  );
}

export async function readPrivateDocument(
  organizationId: string,
  documentId: string,
): Promise<{ body: ReadableStream; size: number } | null> {
  const storage = getStorage();
  try {
    const result = await storage.client.send(
      new GetObjectCommand({ Bucket: storage.bucket, Key: objectKey(organizationId, documentId) }),
    );
    if (!result.Body) return null;
    return { body: result.Body.transformToWebStream(), size: result.ContentLength ?? 0 };
  } catch (error) {
    const status = (error as { $metadata?: { httpStatusCode?: number } }).$metadata?.httpStatusCode;
    if (status === 404) return null;
    throw error;
  }
}

export async function getPrivateDocumentDetails(
  organizationId: string,
  documentId: string,
): Promise<{ size: number; contentType: string } | null> {
  const storage = getStorage();
  try {
    const head = await storage.client.send(
      new HeadObjectCommand({
        Bucket: storage.bucket,
        Key: objectKey(organizationId, documentId),
      }),
    );
    return { size: head.ContentLength ?? 0, contentType: head.ContentType ?? "" };
  } catch (error) {
    const status = (error as { $metadata?: { httpStatusCode?: number } }).$metadata?.httpStatusCode;
    if (status === 404) return null;
    throw error;
  }
}

export async function readPrivateDocumentPrefix(
  organizationId: string,
  documentId: string,
  length: number,
): Promise<Uint8Array> {
  const storage = getStorage();
  const result = await storage.client.send(
    new GetObjectCommand({
      Bucket: storage.bucket,
      Key: objectKey(organizationId, documentId),
      Range: `bytes=0-${length - 1}`,
    }),
  );
  return result.Body ? await result.Body.transformToByteArray() : new Uint8Array();
}

export async function deletePrivateDocument(
  organizationId: string,
  documentId: string,
): Promise<void> {
  const storage = getStorage();
  await storage.client.send(
    new DeleteObjectCommand({ Bucket: storage.bucket, Key: objectKey(organizationId, documentId) }),
  );
}
