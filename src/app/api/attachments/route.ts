import { randomUUID } from "node:crypto";
import { connection } from "next/server";
import { z } from "zod";
import { requireCurrentUser } from "@/infrastructure/auth/require-current-user";
import {
  createTransactionAttachment,
  FinanceInputError,
} from "@/infrastructure/database/repositories/finance-repository";
import {
  deleteAttachmentObject,
  StorageConfigurationError,
  uploadAttachmentObject,
} from "@/infrastructure/storage/neon-object-storage";
import {
  sanitizeAttachmentFileName,
  validateAttachmentFile,
} from "@/lib/validators/attachment-validation";

export async function POST(request: Request) {
  await connection();
  const user = await requireCurrentUser();
  const formData = await request.formData();
  const transactionIdValue = formData.get("transactionId");
  const fileValue = formData.get("file");

  const parsedTxId = z.uuid().safeParse(transactionIdValue);
  if (!parsedTxId.success) {
    return Response.json(
      { error: "Invalid transaction identifier." },
      { status: 400 },
    );
  }

  if (!(fileValue instanceof File)) {
    return Response.json(
      { error: "Choose a file to upload." },
      { status: 400 },
    );
  }

  const fileError = validateAttachmentFile(fileValue);
  if (fileError) {
    return Response.json({ error: fileError }, { status: 400 });
  }

  const safeName = sanitizeAttachmentFileName(fileValue.name);
  const storageKey = `users/${user.id}/transactions/${parsedTxId.data}/${randomUUID()}-${safeName}`;
  const buffer = new Uint8Array(await fileValue.arrayBuffer());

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
    console.error("Failed to upload attachment object.", error);
    return Response.json(
      { error: "Unable to upload attachment." },
      { status: 500 },
    );
  }

  try {
    const attachment = await createTransactionAttachment(user.id, {
      transactionId: parsedTxId.data,
      storageKey,
      fileName: safeName,
      mimeType: fileValue.type,
      fileSize: fileValue.size,
    });

    return Response.json({ attachment }, { status: 201 });
  } catch (error) {
    await deleteAttachmentObject(storageKey).catch(() => undefined);
    if (error instanceof FinanceInputError) {
      return Response.json({ error: error.message }, { status: 400 });
    }
    console.error("Failed to save attachment metadata.", error);
    return Response.json(
      { error: "Unable to save attachment." },
      { status: 500 },
    );
  }
}
