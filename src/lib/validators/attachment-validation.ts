export const MAX_ATTACHMENT_BYTES = 5 * 1024 * 1024;
export const MAX_ATTACHMENTS_PER_TRANSACTION = 3;

export const ALLOWED_ATTACHMENT_MIME_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "application/pdf",
]);

export function sanitizeAttachmentFileName(name: string) {
  const base = name.split(/[\\/]/).pop() ?? "attachment";
  const cleaned = base.replace(/[^a-zA-Z0-9._-]/g, "_").slice(0, 120);
  return cleaned || "attachment";
}

export function validateAttachmentFile(file: File): string | null {
  if (file.size <= 0 || file.size > MAX_ATTACHMENT_BYTES) {
    return "Attachment size must be between 1 byte and 5 MB.";
  }

  if (!ALLOWED_ATTACHMENT_MIME_TYPES.has(file.type)) {
    return "Only JPEG, PNG, WebP, and PDF files are supported.";
  }

  return null;
}
