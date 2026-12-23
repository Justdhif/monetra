import "server-only";

import { getWhatsAppEnv } from "@/config/env";
import {
  ALLOWED_ATTACHMENT_MIME_TYPES,
  MAX_ATTACHMENT_BYTES,
} from "@/lib/validators/attachment-validation";

export class WhatsAppApiError extends Error {
  constructor(readonly status: number) {
    super("The WhatsApp Cloud API request failed.");
    this.name = "WhatsAppApiError";
  }
}

export class WhatsAppMediaError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "WhatsAppMediaError";
  }
}

async function readMediaBody(response: Response) {
  const contentLength = Number(response.headers.get("content-length"));
  if (Number.isFinite(contentLength) && contentLength > MAX_ATTACHMENT_BYTES) {
    throw new WhatsAppMediaError("WhatsApp image exceeds the size limit.");
  }
  if (!response.body) {
    throw new WhatsAppMediaError("WhatsApp returned an empty image.");
  }

  const reader = response.body.getReader();
  const chunks: Uint8Array[] = [];
  let size = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > MAX_ATTACHMENT_BYTES) {
      await reader.cancel();
      throw new WhatsAppMediaError("WhatsApp image exceeds the size limit.");
    }
    chunks.push(value);
  }

  const body = new Uint8Array(size);
  let offset = 0;
  for (const chunk of chunks) {
    body.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return body;
}

export async function downloadWhatsAppImage(mediaId: string) {
  const env = getWhatsAppEnv();
  if (!env.configured || !env.accessToken) {
    throw new Error("WhatsApp Cloud API is not configured.");
  }

  const metadataResponse = await fetch(
    `https://graph.facebook.com/${env.graphApiVersion}/${encodeURIComponent(mediaId)}?fields=url,mime_type,file_size`,
    {
      cache: "no-store",
      signal: AbortSignal.timeout(10_000),
      headers: { Authorization: `Bearer ${env.accessToken}` },
    },
  );
  if (!metadataResponse.ok) {
    throw new WhatsAppApiError(metadataResponse.status);
  }

  const metadata: unknown = await metadataResponse.json();
  if (
    typeof metadata !== "object" ||
    metadata === null ||
    !("url" in metadata) ||
    typeof metadata.url !== "string" ||
    !("mime_type" in metadata) ||
    typeof metadata.mime_type !== "string" ||
    !ALLOWED_ATTACHMENT_MIME_TYPES.has(metadata.mime_type) ||
    metadata.mime_type === "application/pdf"
  ) {
    throw new WhatsAppMediaError("WhatsApp image type is not supported.");
  }

  if (
    "file_size" in metadata &&
    typeof metadata.file_size === "number" &&
    metadata.file_size > MAX_ATTACHMENT_BYTES
  ) {
    throw new WhatsAppMediaError("WhatsApp image exceeds the size limit.");
  }

  const mediaUrl = new URL(metadata.url);
  if (
    mediaUrl.protocol !== "https:" ||
    mediaUrl.port !== "" ||
    mediaUrl.username !== "" ||
    mediaUrl.password !== "" ||
    !(
      mediaUrl.hostname === "lookaside.fbsbx.com" ||
      mediaUrl.hostname.endsWith(".fbcdn.net")
    )
  ) {
    throw new WhatsAppMediaError("WhatsApp returned an invalid image URL.");
  }

  const mediaResponse = await fetch(mediaUrl, {
    cache: "no-store",
    redirect: "error",
    signal: AbortSignal.timeout(10_000),
    headers: { Authorization: `Bearer ${env.accessToken}` },
  });
  if (!mediaResponse.ok) {
    throw new WhatsAppApiError(mediaResponse.status);
  }

  const body = await readMediaBody(mediaResponse);
  if (!body.byteLength) {
    throw new WhatsAppMediaError("WhatsApp returned an empty image.");
  }

  return { body, mimeType: metadata.mime_type };
}

export async function sendWhatsAppText(waId: string, body: string) {
  const env = getWhatsAppEnv();
  if (!env.configured || !env.accessToken || !env.phoneNumberId) {
    throw new Error("WhatsApp Cloud API is not configured.");
  }

  const recipient = /^[0-9]+$/.test(waId)
    ? { to: waId }
    : { recipient: waId };
  const response = await fetch(
    `https://graph.facebook.com/${env.graphApiVersion}/${env.phoneNumberId}/messages`,
    {
      method: "POST",
      cache: "no-store",
      signal: AbortSignal.timeout(5000),
      headers: {
        Authorization: `Bearer ${env.accessToken}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        messaging_product: "whatsapp",
        recipient_type: "individual",
        ...recipient,
        type: "text",
        text: { preview_url: false, body },
      }),
    },
  );

  if (!response.ok) {
    throw new WhatsAppApiError(response.status);
  }
}

export async function sendWhatsAppTypingIndicator(messageId: string) {
  const env = getWhatsAppEnv();
  if (!env.configured || !env.accessToken || !env.phoneNumberId) {
    throw new Error("WhatsApp Cloud API is not configured.");
  }

  const response = await fetch(
    `https://graph.facebook.com/${env.graphApiVersion}/${env.phoneNumberId}/messages`,
    {
      method: "POST",
      cache: "no-store",
      signal: AbortSignal.timeout(3000),
      headers: {
        Authorization: `Bearer ${env.accessToken}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        messaging_product: "whatsapp",
        status: "read",
        message_id: messageId,
        typing_indicator: { type: "text" },
      }),
    },
  );

  if (!response.ok) {
    throw new WhatsAppApiError(response.status);
  }
}
