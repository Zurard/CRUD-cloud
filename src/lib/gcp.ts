import { BigQuery } from "@google-cloud/bigquery";
import { PubSub } from "@google-cloud/pubsub";
import { Storage } from "@google-cloud/storage";
import { getOptionalServerEnv } from "@/lib/env";

const optionalEnv = getOptionalServerEnv();
const storage = optionalEnv.GCP_BUCKET_NAME ? new Storage() : null;
const pubSub = optionalEnv.GCP_PUBSUB_TOPIC ? new PubSub() : null;
const bigQuery = optionalEnv.GCP_BIGQUERY_DATASET ? new BigQuery() : null;

export async function uploadTicketIfConfigured(
  fileName: string,
  fileBuffer: Buffer,
  contentType: string,
) {
  if (!storage || !optionalEnv.GCP_BUCKET_NAME) {
    return null;
  }

  const bucket = storage.bucket(optionalEnv.GCP_BUCKET_NAME);
  const file = bucket.file(fileName);

  await file.save(fileBuffer, {
    metadata: { contentType },
    resumable: false,
  });

  return `gs://${optionalEnv.GCP_BUCKET_NAME}/${fileName}`;
}

export async function publishBookingEventIfConfigured(payload: Record<string, unknown>) {
  if (!pubSub || !optionalEnv.GCP_PUBSUB_TOPIC) {
    return;
  }

  const topic = pubSub.topic(optionalEnv.GCP_PUBSUB_TOPIC);
  await topic.publishMessage({ data: Buffer.from(JSON.stringify(payload)) });
}

export async function insertAnalyticsIfConfigured(row: Record<string, unknown>) {
  if (!bigQuery || !optionalEnv.GCP_BIGQUERY_DATASET) {
    return;
  }

  const table = bigQuery.dataset(optionalEnv.GCP_BIGQUERY_DATASET).table("booking_events");
  await table.insert([row]);
}
