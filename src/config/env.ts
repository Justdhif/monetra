import "server-only";

import { z } from "zod";

const serverEnvSchema = z.object({
  DATABASE_URL: z.string().url(),
  BETTER_AUTH_SECRET: z.string().min(32),
  BETTER_AUTH_URL: z.string().url(),
  BETTER_AUTH_JWKS_URL: z.string().url().optional(),
  AWS_ENDPOINT_URL_S3: z.string().url().optional(),
  AWS_ACCESS_KEY_ID: z.string().min(1).optional(),
  AWS_SECRET_ACCESS_KEY: z.string().min(1).optional(),
  AWS_REGION: z.string().min(1).optional(),
  NEON_STORAGE_BUCKET: z.string().min(1).optional(),
  NEON_PRIVATE_STORAGE_BUCKET: z.string().min(1).optional(),
  NEON_PUBLIC_STORAGE_BUCKET: z.string().min(1).optional(),
  WHATSAPP_APP_SECRET: z.string().min(1).optional(),
  WHATSAPP_ACCESS_TOKEN: z.string().min(1).optional(),
  WHATSAPP_PHONE_NUMBER_ID: z.string().regex(/^\d{1,40}$/).optional(),
  WHATSAPP_VERIFY_TOKEN: z.string().min(32).optional(),
  WHATSAPP_GRAPH_API_VERSION: z
    .string()
    .regex(/^v\d+\.\d+$/)
    .optional(),
  GROQ_API_KEY: z.string().min(1).optional(),
  GROQ_MODEL: z.string().min(1).optional(),
});

export function getServerEnv() {
  return serverEnvSchema.parse(process.env);
}

export function getWhatsAppEnv() {
  const env = getServerEnv();
  const {
    WHATSAPP_APP_SECRET,
    WHATSAPP_ACCESS_TOKEN,
    WHATSAPP_PHONE_NUMBER_ID,
    WHATSAPP_VERIFY_TOKEN,
  } = env;

  return {
    appSecret: WHATSAPP_APP_SECRET,
    accessToken: WHATSAPP_ACCESS_TOKEN,
    phoneNumberId: WHATSAPP_PHONE_NUMBER_ID,
    verifyToken: WHATSAPP_VERIFY_TOKEN,
    graphApiVersion: env.WHATSAPP_GRAPH_API_VERSION ?? "v27.0",
    configured: Boolean(
      WHATSAPP_APP_SECRET &&
        WHATSAPP_ACCESS_TOKEN &&
        WHATSAPP_PHONE_NUMBER_ID &&
        WHATSAPP_VERIFY_TOKEN,
    ),
  };
}
