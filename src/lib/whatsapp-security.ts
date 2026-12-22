import { createHmac, createHash, timingSafeEqual } from "node:crypto";

export function hashWhatsAppToken(token: string) {
  return createHash("sha256").update(token).digest("hex");
}

export function createWhatsAppConfirmationCode(
  messageId: string,
  appSecret: string,
) {
  return createHmac("sha256", appSecret)
    .update(`whatsapp-confirmation:${messageId}`)
    .digest("hex")
    .slice(0, 16)
    .toUpperCase();
}

export function verifyMetaWebhookSignature(
  rawBody: string | Uint8Array,
  signature: string | null,
  appSecret: string,
) {
  const match = signature?.match(/^sha256=([a-f0-9]{64})$/i);
  if (!match) {
    return false;
  }

  const received = Buffer.from(match[1], "hex");
  const expected = createHmac("sha256", appSecret)
    .update(rawBody)
    .digest();

  return (
    received.length === expected.length && timingSafeEqual(received, expected)
  );
}

export function verifyWhatsAppChallenge(
  received: string | null,
  expected: string,
) {
  if (!received) {
    return false;
  }

  const receivedBytes = Buffer.from(received);
  const expectedBytes = Buffer.from(expected);

  return (
    receivedBytes.length === expectedBytes.length &&
    timingSafeEqual(receivedBytes, expectedBytes)
  );
}
