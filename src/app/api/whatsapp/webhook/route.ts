import { getWhatsAppEnv } from "@/config/env";
import { handleWhatsAppWebhook } from "@/infrastructure/whatsapp/whatsapp-message-handler";
import { whatsappWebhookSchema } from "@/lib/validators/whatsapp-webhook-schema";
import { verifyMetaWebhookSignature, verifyWhatsAppChallenge } from "@/lib/whatsapp-security";

const MAX_WEBHOOK_BYTES = 256 * 1024;

async function readLimitedBody(request: Request): Promise<Uint8Array | null> {
  if (
    Number(request.headers.get("content-length")) > MAX_WEBHOOK_BYTES ||
    !request.body
  ) {
    return null;
  }

  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let size = 0;

  while (true) {
    const { done, value } = await reader.read();
    if (done) {
      break;
    }

    size += value.byteLength;
    if (size > MAX_WEBHOOK_BYTES) {
      await reader.cancel();
      return null;
    }
    chunks.push(value);
  }

  const bytes = new Uint8Array(size);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.byteLength;
  }

  return bytes;
}

export async function GET(request: Request) {
  const env = getWhatsAppEnv();
  if (!env.configured || !env.verifyToken) {
    return Response.json(
      { error: "WhatsApp webhook is not configured." },
      { status: 503 },
    );
  }

  const url = new URL(request.url);
  const mode = url.searchParams.get("hub.mode");
  const token = url.searchParams.get("hub.verify_token");
  const challenge = url.searchParams.get("hub.challenge");

  if (
    mode !== "subscribe" ||
    !verifyWhatsAppChallenge(token, env.verifyToken) ||
    !challenge
  ) {
    return new Response("Forbidden", { status: 403 });
  }

  return new Response(challenge, {
    headers: { "Cache-Control": "no-store", "Content-Type": "text/plain" },
  });
}

export async function POST(request: Request) {
  const env = getWhatsAppEnv();
  if (!env.configured || !env.appSecret) {
    return Response.json(
      { error: "WhatsApp webhook is not configured." },
      { status: 503 },
    );
  }

  const rawBody = await readLimitedBody(request);
  if (!rawBody) {
    return Response.json({ error: "Invalid webhook body." }, { status: 413 });
  }

  if (
    !verifyMetaWebhookSignature(
      rawBody,
      request.headers.get("x-hub-signature-256"),
      env.appSecret,
    )
  ) {
    return Response.json({ error: "Invalid webhook signature." }, { status: 401 });
  }

  let body: unknown;
  try {
    body = JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(rawBody));
  } catch {
    return Response.json({ error: "Invalid webhook JSON." }, { status: 400 });
  }

  const parsed = whatsappWebhookSchema.safeParse(body);
  if (!parsed.success) {
    return Response.json({ error: "Invalid webhook payload." }, { status: 400 });
  }

  try {
    await handleWhatsAppWebhook(parsed.data);
    return Response.json({ received: true });
  } catch (error) {
    const errorName = error instanceof Error ? error.name : "UnknownError";
    console.error("WhatsApp webhook processing failed.", { errorName });
    return Response.json(
      { error: "Unable to process WhatsApp webhook." },
      { status: 500 },
    );
  }
}
