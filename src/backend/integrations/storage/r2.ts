import "server-only";

import {
  DeleteObjectCommand,
  GetObjectCommand,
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
}): Promise<{ objectKey: string; uploadUrl: string; expiresInSeconds: number }> {
  const storage = getStorage();
  const key = objectKey(input.organizationId, input.documentId);
  const expiresInSeconds = 300;
  const uploadUrl = await getSignedUrl(
    storage.client,
    new PutObjectCommand({ Bucket: storage.bucket, Key: key, ContentType: input.contentType }),
    { expiresIn: expiresInSeconds },
  );
  return { objectKey: key, uploadUrl, expiresInSeconds };
}

export async function createPrivateDownloadUrl(
  organizationId: string,
  documentId: string,
): Promise<string> {
  const storage = getStorage();
  return getSignedUrl(
    storage.client,
    new GetObjectCommand({ Bucket: storage.bucket, Key: objectKey(organizationId, documentId) }),
    { expiresIn: 300 },
  );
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
