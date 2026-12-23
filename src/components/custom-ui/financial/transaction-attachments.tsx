"use client";

import { Trash2 } from "lucide-react";
import { useState } from "react";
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
  const [attachments, setAttachments] = useState(initialAttachments);
  const [removedAttachmentIds, setRemovedAttachmentIds] = useState<string[]>(
    [],
  );

  function stageDelete(attachmentId: string) {
    setAttachments((current) =>
      current.filter((attachment) => attachment.id !== attachmentId),
    );
    setRemovedAttachmentIds((current) =>
      current.includes(attachmentId) ? current : [...current, attachmentId],
    );
  }

  const documentAttachments = attachments.filter(
    (attachment) => !attachment.mimeType.startsWith("image/"),
  );

  return (
    <div>
      <AttachmentDropzone
        attachmentCount={attachments.length}
        deferChanges
        existingAttachments={attachments}
        id={`transaction-attachments-${transactionId}`}
        onDeleteExisting={stageDelete}
      />
      {removedAttachmentIds.map((attachmentId) => (
        <input
          key={attachmentId}
          name="removedAttachmentIds"
          type="hidden"
          value={attachmentId}
        />
      ))}

      {documentAttachments.length > 0 ? (
        <ul aria-label="Uploaded attachments" className="mt-2.5 space-y-1.5">
          {documentAttachments.map((attachment) => (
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
                onClick={() => stageDelete(attachment.id)}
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
