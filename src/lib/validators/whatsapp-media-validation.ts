export const MAX_WHATSAPP_AUDIO_BYTES = 25_000_000;

export const ALLOWED_WHATSAPP_AUDIO_MIME_TYPES = new Set([
  "audio/flac",
  "audio/mp4",
  "audio/mpeg",
  "audio/ogg",
  "audio/wav",
  "audio/webm",
]);

export function normalizeWhatsAppMediaMimeType(mimeType: string) {
  return mimeType.split(";")[0]?.trim().toLocaleLowerCase("en-US") ?? "";
}

export function isSupportedWhatsAppAudioMimeType(mimeType: string) {
  return ALLOWED_WHATSAPP_AUDIO_MIME_TYPES.has(
    normalizeWhatsAppMediaMimeType(mimeType),
  );
}

export function getWhatsAppAudioFileExtension(mimeType: string) {
  switch (normalizeWhatsAppMediaMimeType(mimeType)) {
    case "audio/flac":
      return "flac";
    case "audio/mp4":
      return "m4a";
    case "audio/mpeg":
      return "mp3";
    case "audio/ogg":
      return "ogg";
    case "audio/wav":
      return "wav";
    case "audio/webm":
      return "webm";
    default:
      return null;
  }
}

export function hasValidWhatsAppAudioSignature(
  bytes: Uint8Array,
  mimeType: string,
) {
  const normalizedMimeType = normalizeWhatsAppMediaMimeType(mimeType);
  if (normalizedMimeType === "audio/flac") {
    return new TextDecoder().decode(bytes.subarray(0, 4)) === "fLaC";
  }
  if (normalizedMimeType === "audio/mp4") {
    return new TextDecoder().decode(bytes.subarray(4, 8)) === "ftyp";
  }
  if (normalizedMimeType === "audio/mpeg") {
    return (
      new TextDecoder().decode(bytes.subarray(0, 3)) === "ID3" ||
      (bytes[0] === 0xff && ((bytes[1] ?? 0) & 0xe0) === 0xe0)
    );
  }
  if (normalizedMimeType === "audio/ogg") {
    return new TextDecoder().decode(bytes.subarray(0, 4)) === "OggS";
  }
  if (normalizedMimeType === "audio/wav") {
    return (
      new TextDecoder().decode(bytes.subarray(0, 4)) === "RIFF" &&
      new TextDecoder().decode(bytes.subarray(8, 12)) === "WAVE"
    );
  }
  if (normalizedMimeType === "audio/webm") {
    return (
      bytes[0] === 0x1a &&
      bytes[1] === 0x45 &&
      bytes[2] === 0xdf &&
      bytes[3] === 0xa3
    );
  }
  return false;
}
