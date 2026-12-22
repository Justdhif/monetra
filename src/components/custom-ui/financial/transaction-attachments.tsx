"use client";

import { Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { AttachmentDropzone } from "@/components/custom-ui/financial/attachment-dropzone";

export interface AttachmentItem {
  id: string;
  transactionId: string;
  fileName: string;
  mimeType: string;
  fileSize: number;
}

function formatFileSize(bytes: number) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function TransactionAttachments({
  transactionId,
  initialAttachments,
}: {
  transactionId: string;
  initialAttachments: AttachmentItem[];
}) {
  const router = useRouter();
  const [attachments, setAttachments] = useState<AttachmentItem[]>(initialAttachments);
  const [isUploading, setIsUploading] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  async function handleFilesSelected(files: File[]) {
    setErrorMessage(null);
    setIsUploading(true);
    let uploadedCount = 0;

    try {
      for (const file of files) {
        const formData = new FormData();
        formData.append("transactionId", transactionId);
        formData.append("file", file);

        const response = await fetch("/api/attachments", {
          method: "POST",
          body: formData,
        });

        const payload = (await response.json().catch(() => ({}))) as {
          attachment?: AttachmentItem;
          error?: string;
        };
        const attachment = payload.attachment;

        if (!response.ok || !attachment) {
          setErrorMessage(payload.error ?? "Unable to upload attachment.");
          break;
        }

        setAttachments((prev) => [attachment, ...prev]);
        uploadedCount += 1;
      }
    } catch {
      setErrorMessage("Network error while uploading attachment.");
    } finally {
      setIsUploading(false);
      if (uploadedCount > 0) {
        const label = uploadedCount === 1 ? "attachment" : "attachments";
        toast.success(`${uploadedCount} ${label} uploaded.`);
        router.refresh();
      }
    }
  }

  async function handleDelete(attachmentId: string) {
    setErrorMessage(null);
    setDeletingId(attachmentId);

    try {
      const response = await fetch(`/api/attachments/${attachmentId}`, {
        method: "DELETE",
      });

      if (!response.ok) {
        const payload = (await response.json().catch(() => ({}))) as {
          error?: string;
        };
        setErrorMessage(payload.error ?? "Unable to delete attachment.");
        return;
      }

      setAttachments((prev) => prev.filter((item) => item.id !== attachmentId));
      toast.success("Attachment deleted.");
      router.refresh();
    } catch {
      setErrorMessage("Network error while deleting attachment.");
    } finally {
      setDeletingId(null);
    }
  }

  async function handleReplaceExisting(
    attachmentId: string,
    file: File,
  ): Promise<string | null> {
    setErrorMessage(null);
    setIsUploading(true);

    try {
      const formData = new FormData();
      formData.append("file", file);

      const response = await fetch(`/api/attachments/${attachmentId}`, {
        method: "PUT",
        body: formData,
      });

      const payload = (await response.json().catch(() => ({}))) as {
        attachment?: AttachmentItem;
        error?: string;
      };
      const attachment = payload.attachment;

      if (!response.ok || !attachment) {
        setErrorMessage(payload.error ?? "Unable to replace attachment.");
        return null;
      }

      setAttachments((prev) =>
        prev.map((item) => (item.id === attachmentId ? attachment : item)),
      );
      toast.success("Attachment replaced.");
      router.refresh();
      return attachment.id;
    } catch {
      setErrorMessage("Network error while replacing attachment.");
      return null;
    } finally {
      setIsUploading(false);
    }
  }

  return (
    <div>
      <AttachmentDropzone
        attachmentCount={attachments.length}
        deletingAttachmentId={deletingId}
        existingAttachments={attachments}
        id={`transaction-attachments-${transactionId}`}
        isUploading={isUploading}
        onFilesSelected={handleFilesSelected}
        onDeleteExisting={handleDelete}
        onReplaceExisting={handleReplaceExisting}
      />
      {errorMessage ? (
        <p className="mt-2 text-xs text-destructive" role="alert">
          {errorMessage}
        </p>
      ) : null}

      {attachments.some(
        (attachment) => !attachment.mimeType.startsWith("image/"),
      ) ? (
        <ul aria-label="Uploaded attachments" className="mt-2.5 space-y-1.5">
          {attachments
            .filter((attachment) => !attachment.mimeType.startsWith("image/"))
            .map((attachment) => (
              <li
                className="flex items-center justify-between gap-2 rounded-lg border border-border bg-background px-2.5 py-1.5 text-xs"
                key={attachment.id}
              >
                <a
                  className="min-w-0 truncate font-medium text-primary underline-offset-2 hover:underline"
                  href={`/api/attachments/${attachment.id}`}
                  rel="noopener noreferrer"
                  target="_blank"
                >
                  {attachment.fileName}{" "}
                  <span className="font-normal text-muted-foreground">
                    ({formatFileSize(attachment.fileSize)})
                  </span>
                </a>
                <Button
                  aria-label={`Delete ${attachment.fileName}`}
                  className="size-7 shrink-0 text-muted-foreground hover:text-destructive"
                  disabled={deletingId === attachment.id}
                  onClick={() => handleDelete(attachment.id)}
                  size="icon-xs"
                  type="button"
                  variant="ghost"
                >
                  <Trash2 aria-hidden="true" className="size-3.5" />
                </Button>
              </li>
            ))}
        </ul>
      ) : null}
    </div>
  );
}
