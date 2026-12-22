import "server-only";

import { getWhatsAppEnv } from "@/config/env";

export class WhatsAppApiError extends Error {
  constructor(readonly status: number) {
    super("The WhatsApp Cloud API request failed.");
    this.name = "WhatsAppApiError";
  }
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
