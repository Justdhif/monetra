import { randomUUID } from "node:crypto";
import { connection } from "next/server";
import { z } from "zod";
import { requireCurrentUser } from "@/infrastructure/auth/require-current-user";
import {
  deleteTransactionAttachment,
  getAttachmentById,
  replaceTransactionAttachment,
} from "@/infrastructure/database/repositories/finance-repository";
import {
  deleteAttachmentObject,
  getAttachmentObject,
  StorageConfigurationError,
  uploadAttachmentObject,
} from "@/infrastructure/storage/neon-object-storage";
import {
  sanitizeAttachmentFileName,
  validateAttachmentFile,
} from "@/lib/validators/attachment-validation";

export async function GET(
  _request: Request,
  context: { params: Promise<{ attachmentId: string }> },
) {
  await connection();
  const [{ attachmentId }, user] = await Promise.all([
    context.params,
    requireCurrentUser(),
  ]);

  const parsedId = z.uuid().safeParse(attachmentId);
  if (!parsedId.success) {
    return Response.json({ error: "Invalid attachment identifier." }, { status: 400 });
  }

  const attachment = await getAttachmentById(user.id, parsedId.data);
  if (!attachment) {
    return Response.json({ error: "Attachment not found." }, { status: 404 });
  }

  try {
    const object = await getAttachmentObject(attachment.storageKey);
    const bytes = await object.Body?.transformToByteArray();

    if (!bytes) {
      return Response.json({ error: "Attachment data unavailable." }, { status: 404 });
    }

    return new Response(Buffer.from(bytes), {
      headers: {
        "Content-Type": attachment.mimeType,
        "Content-Disposition": `inline; filename="${attachment.fileName.replace(/"/g, "")}"`,
        "Cache-Control": "private, no-store",
      },
    });
  } catch (error) {
    if (error instanceof StorageConfigurationError) {
      return Response.json({ error: error.message }, { status: 503 });
    }
    console.error("Failed to download attachment object.", error);
    return Response.json({ error: "Unable to load attachment." }, { status: 500 });
  }
}

export async function PUT(
  request: Request,
  context: { params: Promise<{ attachmentId: string }> },
) {
  await connection();
  const [{ attachmentId }, user] = await Promise.all([
    context.params,
    requireCurrentUser(),
  ]);

  const parsedId = z.uuid().safeParse(attachmentId);
  if (!parsedId.success) {
    return Response.json({ error: "Invalid attachment identifier." }, { status: 400 });
  }

  const existing = await getAttachmentById(user.id, parsedId.data);
  if (!existing) {
    return Response.json({ error: "Attachment not found." }, { status: 404 });
  }

  let formData: FormData;
  try {
    formData = await request.formData();
  } catch {
    return Response.json({ error: "Invalid attachment form data." }, { status: 400 });
  }

  const fileValue = formData.get("file");
  if (!(fileValue instanceof File)) {
    return Response.json({ error: "Choose an image to replace this file." }, { status: 400 });
  }

  if (!fileValue.type.startsWith("image/")) {
    return Response.json({ error: "Replacement file must be an image." }, { status: 400 });
  }

  const fileError = validateAttachmentFile(fileValue);
  if (fileError) {
    return Response.json({ error: fileError }, { status: 400 });
  }

  const safeName = sanitizeAttachmentFileName(fileValue.name);
  const storageKey = `users/${user.id}/transactions/${existing.transactionId}/${randomUUID()}-${safeName}`;
  let buffer: Uint8Array;
  try {
    buffer = new Uint8Array(await fileValue.arrayBuffer());
  } catch {
    return Response.json({ error: "Unable to read the replacement image." }, { status: 400 });
  }

  try {
    await uploadAttachmentObject({
      key: storageKey,
      body: buffer,
      contentType: fileValue.type,
    });
  } catch (error) {
    if (error instanceof StorageConfigurationError) {
      return Response.json({ error: error.message }, { status: 503 });
    }
    console.error("Failed to upload replacement attachment object.", error);
    return Response.json(
      { error: "Unable to replace attachment." },
      { status: 500 },
    );
  }

  let replacement: Awaited<ReturnType<typeof replaceTransactionAttachment>>;
  try {
    replacement = await replaceTransactionAttachment(user.id, parsedId.data, {
      storageKey,
      fileName: safeName,
      mimeType: fileValue.type,
      fileSize: fileValue.size,
    });
  } catch (error) {
    await deleteAttachmentObject(storageKey).catch((cleanupError) => {
      console.error("Failed to remove an unused replacement attachment.", cleanupError);
    });
    console.error("Failed to replace attachment metadata.", error);
    return Response.json(
      { error: "Unable to replace attachment." },
      { status: 500 },
    );
  }

  if (!replacement) {
    await deleteAttachmentObject(storageKey).catch((error) => {
      console.error("Failed to remove an unused replacement attachment.", error);
    });
    return Response.json({ error: "Attachment not found." }, { status: 404 });
  }

  await deleteAttachmentObject(replacement.previousStorageKey).catch((error) => {
    console.error("Failed to remove the previous attachment object.", error);
  });

  return Response.json({ attachment: replacement.attachment });
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ attachmentId: string }> },
) {
  await connection();
  const [{ attachmentId }, user] = await Promise.all([
    context.params,
    requireCurrentUser(),
  ]);

  const parsedId = z.uuid().safeParse(attachmentId);
  if (!parsedId.success) {
    return Response.json({ error: "Invalid attachment identifier." }, { status: 400 });
  }

  const deleted = await deleteTransactionAttachment(user.id, parsedId.data);
  if (!deleted) {
    return Response.json({ error: "Attachment not found." }, { status: 404 });
  }

  await deleteAttachmentObject(deleted.storageKey).catch((error) => {
    console.error("Failed to remove attachment object from storage.", error);
  });

  return Response.json({ deleted: true });
}
