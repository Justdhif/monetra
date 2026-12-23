import "server-only";

import { getWhatsAppEnv } from "@/config/env";
import {
  ALLOWED_ATTACHMENT_MIME_TYPES,
  MAX_ATTACHMENT_BYTES,
} from "@/lib/validators/attachment-validation";

type WhatsAppReplyButton = {
  id: string;
  title: string;
};

export class WhatsAppApiError extends Error {
  constructor(readonly status: number) {
    super("The WhatsApp Cloud API request failed.");
    this.name = "WhatsAppApiError";
  }
}

async function getOutboundMessageId(response: Response) {
  const payload: unknown = await response.json();
  if (
    typeof payload === "object" &&
    payload !== null &&
    "messages" in payload &&
    Array.isArray(payload.messages) &&
    typeof payload.messages[0] === "object" &&
    payload.messages[0] !== null &&
    "id" in payload.messages[0] &&
    typeof payload.messages[0].id === "string"
  ) {
    return payload.messages[0].id;
  }

  throw new Error("WhatsApp did not return an outbound message ID.");
}

function getRecipient(waId: string) {
  return /^[0-9]+$/.test(waId) ? { to: waId } : { recipient: waId };
}

async function sendWhatsAppMessage(waId: string, payload: object) {
  const env = getWhatsAppEnv();
  if (!env.configured || !env.accessToken || !env.phoneNumberId) {
    throw new Error("WhatsApp Cloud API is not configured.");
  }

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
        ...getRecipient(waId),
        ...payload,
      }),
    },
  );

  if (!response.ok) {
    throw new WhatsAppApiError(response.status);
  }
  return getOutboundMessageId(response);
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
  return sendWhatsAppMessage(waId, {
    type: "text",
    text: { preview_url: false, body },
  });
}

export async function sendWhatsAppInteractiveButtons(
  waId: string,
  body: string,
  buttons: [WhatsAppReplyButton, WhatsAppReplyButton],
) {
  if (body.length > 1024) {
    throw new Error("WhatsApp interactive preview exceeds 1024 characters.");
  }

  return sendWhatsAppMessage(waId, {
    type: "interactive",
    interactive: {
      type: "button",
      body: { text: body },
      action: {
        buttons: buttons.map((button) => ({
          type: "reply",
          reply: { id: button.id, title: button.title },
        })),
      },
    },
  });
}

export async function sendWhatsAppReaction(
  waId: string,
  messageId: string,
  emoji: string,
) {
  return sendWhatsAppMessage(waId, {
    type: "reaction",
    reaction: { message_id: messageId, emoji },
  });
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
