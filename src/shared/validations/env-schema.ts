import { z } from "zod";

const emptyToUndefined = (value: unknown) =>
  typeof value === "string" && value.trim() === "" ? undefined : value;
const optionalNonEmpty = z.preprocess(emptyToUndefined, z.string().trim().min(1).optional());
const optionalEmail = z.preprocess(emptyToUndefined, z.string().email().optional());
const optionalMfaEncryptionKey = z.preprocess(
  emptyToUndefined,
  z
    .string()
    .regex(/^[A-Za-z0-9+/]{43}=$/, "must be a base64-encoded 32-byte key")
    .refine((value) => Buffer.from(value, "base64").length === 32, "must decode to 32 bytes")
    .optional(),
);

export const serverEnvSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  APP_URL: z.string().url().default("http://localhost:3000"),
  MONGODB_URI: z.preprocess(
    emptyToUndefined,
    z
      .string()
      .trim()
      .min(1)
      .refine(
        (uri) => uri.startsWith("mongodb://") || uri.startsWith("mongodb+srv://"),
        "must use mongodb:// or mongodb+srv://",
      )
      .optional(),
  ),
  MONGODB_TLS: z.preprocess(emptyToUndefined, z.enum(["true", "false"]).optional()),
  AUTH_SECRET: optionalNonEmpty,
  MFA_ENCRYPTION_KEY: optionalMfaEncryptionKey,
  INTERNAL_HEALTH_TOKEN: optionalNonEmpty,
  R2_ACCOUNT_ID: optionalNonEmpty,
  R2_ACCESS_KEY_ID: optionalNonEmpty,
  R2_SECRET_ACCESS_KEY: optionalNonEmpty,
  R2_BUCKET_NAME: optionalNonEmpty,
  R2_PUBLIC_URL: z.preprocess(emptyToUndefined, z.string().url().optional()),
  R2_S3_API_ENDPOINT: z.preprocess(emptyToUndefined, z.string().url().optional()),
  R2_ENDPOINT: z.preprocess(emptyToUndefined, z.string().url().optional()),
  STRIPE_SECRET_KEY: optionalNonEmpty,
  STRIPE_WEBHOOK_SECRET: optionalNonEmpty,
  SMTP_HOST: optionalNonEmpty,
  SMTP_PORT: z.coerce.number().int().min(1).max(65535).default(587),
  SMTP_SECURE: z.enum(["true", "false"]).default("false"),
  SMTP_USER: optionalNonEmpty,
  SMTP_PASSWORD: optionalNonEmpty,
  SMTP_FROM_EMAIL: optionalEmail,
  SMTP_FROM_NAME: z.string().default("ECOMPEE"),
  ALL_ACTION_SAFETY_EMAIL: optionalEmail,
  REQUEST_LINK_TTL_DAYS: z.coerce.number().int().min(1).max(30).default(7),
  WORKER_ENABLED: z.enum(["true", "false"]).default("false"),
  WORKER_TIMEZONE: z.string().default("Europe/Dublin"),
});

export type ServerEnv = z.infer<typeof serverEnvSchema>;

export function parseServerEnv(input: NodeJS.ProcessEnv | Record<string, string | undefined>) {
  return serverEnvSchema.safeParse(input);
}
