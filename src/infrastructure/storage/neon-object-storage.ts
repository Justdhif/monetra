import "server-only";

import {
  DeleteObjectCommand,
  GetObjectCommand,
  PutObjectCommand,
  S3Client,
} from "@aws-sdk/client-s3";
import { getServerEnv } from "@/config/env";

const DEFAULT_PRIVATE_BUCKET = "private-storage";
const DEFAULT_PUBLIC_BUCKET = "files";

export class StorageConfigurationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "StorageConfigurationError";
  }
}

function getStorageClient(visibility: "private" | "public" = "private") {
  const {
    AWS_ACCESS_KEY_ID,
    AWS_ENDPOINT_URL_S3,
    AWS_REGION,
    AWS_SECRET_ACCESS_KEY,
    NEON_PRIVATE_STORAGE_BUCKET,
    NEON_PUBLIC_STORAGE_BUCKET,
    NEON_STORAGE_BUCKET,
  } = getServerEnv();

  if (
    !AWS_ENDPOINT_URL_S3 ||
    !AWS_ACCESS_KEY_ID ||
    !AWS_SECRET_ACCESS_KEY ||
    !AWS_REGION
  ) {
    throw new StorageConfigurationError(
      "Neon Object Storage credentials are not configured.",
    );
  }

  const bucket =
    visibility === "private"
      ? (NEON_PRIVATE_STORAGE_BUCKET ??
        NEON_STORAGE_BUCKET ??
        DEFAULT_PRIVATE_BUCKET)
      : (NEON_PUBLIC_STORAGE_BUCKET ?? DEFAULT_PUBLIC_BUCKET);

  return {
    bucket,
    client: new S3Client({
      region: AWS_REGION,
      endpoint: AWS_ENDPOINT_URL_S3,
      forcePathStyle: true,
      credentials: {
        accessKeyId: AWS_ACCESS_KEY_ID,
        secretAccessKey: AWS_SECRET_ACCESS_KEY,
      },
    }),
  };
}

export async function uploadAttachmentObject(input: {
  key: string;
  body: Uint8Array;
  contentType: string;
}) {
  const { bucket, client } = getStorageClient("private");
  await client.send(
    new PutObjectCommand({
      Bucket: bucket,
      Key: input.key,
      Body: input.body,
      ContentType: input.contentType,
    }),
  );
}

export async function getAttachmentObject(key: string) {
  const { bucket, client } = getStorageClient("private");
  return client.send(
    new GetObjectCommand({
      Bucket: bucket,
      Key: key,
    }),
  );
}

export async function deleteAttachmentObject(key: string) {
  const { bucket, client } = getStorageClient("private");
  await client.send(
    new DeleteObjectCommand({
      Bucket: bucket,
      Key: key,
    }),
  );
}
