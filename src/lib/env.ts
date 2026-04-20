import { z } from "zod";

const envSchema = z.object({
  DATABASE_URL: z.string().min(1),
  APP_SECRET: z.string().min(16).optional(),
  GCP_PROJECT_ID: z.string().min(1).optional(),
  GCP_BUCKET_NAME: z.string().min(1).optional(),
  GCP_PUBSUB_TOPIC: z.string().min(1).optional(),
  GCP_BIGQUERY_DATASET: z.string().min(1).optional(),
});

export type ServerEnv = z.infer<typeof envSchema>;

function readRawEnv() {
  return {
    DATABASE_URL: process.env.DATABASE_URL,
    APP_SECRET: process.env.APP_SECRET,
    GCP_PROJECT_ID: process.env.GCP_PROJECT_ID,
    GCP_BUCKET_NAME: process.env.GCP_BUCKET_NAME,
    GCP_PUBSUB_TOPIC: process.env.GCP_PUBSUB_TOPIC,
    GCP_BIGQUERY_DATASET: process.env.GCP_BIGQUERY_DATASET,
  };
}

export function getServerEnv(): ServerEnv {
  const parsed = envSchema.safeParse(readRawEnv());

  if (!parsed.success) {
    console.error("Invalid environment variables", parsed.error.flatten().fieldErrors);
    throw new Error("Environment validation failed");
  }

  return parsed.data;
}

export function getOptionalServerEnv(): Partial<ServerEnv> {
  const raw = readRawEnv();

  return {
    DATABASE_URL: raw.DATABASE_URL,
    APP_SECRET: raw.APP_SECRET,
    GCP_PROJECT_ID: raw.GCP_PROJECT_ID,
    GCP_BUCKET_NAME: raw.GCP_BUCKET_NAME,
    GCP_PUBSUB_TOPIC: raw.GCP_PUBSUB_TOPIC,
    GCP_BIGQUERY_DATASET: raw.GCP_BIGQUERY_DATASET,
  };
}
