import { z } from "zod";

const publicEnvSchema = z.object({
  NEXT_PUBLIC_APP_NAME: z.string().trim().min(1).default("ECOMPEE"),
  NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY: z.string().trim().optional(),
});

export function parsePublicEnv(input: Record<string, string | undefined>) {
  return publicEnvSchema.safeParse(input);
}

/** Public settings only. Secret server configuration lives in config/env.ts. */
export function getPublicEnv() {
  const result = parsePublicEnv({
    NEXT_PUBLIC_APP_NAME: process.env.NEXT_PUBLIC_APP_NAME,
    NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY: process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY,
  });
  if (!result.success) throw new Error("Invalid public environment configuration.");
  return result.data;
}
