"use client";

import {
  FileText,
  ImagePlus,
  MoreHorizontal,
  Paperclip,
  Pencil,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { cn } from "@/lib/utils";
import {
  MAX_ATTACHMENTS_PER_TRANSACTION,
  validateAttachmentFile,
} from "@/lib/validators/attachment-validation";

interface PreviewEntry {
  id: string;
  file: File;
  previewUrl: string | null;
  replacementForAttachmentId?: string;
}

interface ExistingAttachment {
  id: string;
  fileName: string;
  mimeType: string;
}

interface ImagePreview {
  id: string;
  fileName: string;
  src: string;
  isExisting: boolean;
  attachmentId?: string;
  entryId?: string;
}

function formatBytes(bytes: number) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function syncInputFiles(input: HTMLInputElement | null, files: File[]) {
  if (!input) return;
  const transfer = new DataTransfer();
  for (const file of files) {
    transfer.items.add(file);
  }
  input.files = transfer.files;
}

export function AttachmentDropzone({
  name = "attachments",
  id = "tx-attachments-input",
  attachmentCount,
  isUploading = false,
  existingAttachments = [],
  deletingAttachmentId,
  deferChanges = false,
  onDeleteExisting,
  onReplaceExisting,
  onFilesSelected,
}: {
  name?: string;
  id?: string;
  attachmentCount?: number;
  isUploading?: boolean;
  existingAttachments?: ExistingAttachment[];
  deletingAttachmentId?: string | null;
  deferChanges?: boolean;
  onDeleteExisting?: (attachmentId: string) => void;
  onReplaceExisting?: (
    attachmentId: string,
    file: File,
  ) => Promise<string | null>;
  onFilesSelected?: (files: File[]) => Promise<void>;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const replaceInputRef = useRef<HTMLInputElement>(null);
  const replacementFormInputRef = useRef<HTMLInputElement>(null);
  const replaceTargetRef = useRef<ImagePreview | null>(null);
  const nextIdRef = useRef(0);
  const previewUrlsRef = useRef(new Set<string>());
  const [entries, setEntries] = useState<PreviewEntry[]>([]);
  const [selectedPreviewId, setSelectedPreviewId] = useState<string | null>(null);
  const [actionsOpen, setActionsOpen] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [previewVersion, setPreviewVersion] = useState(0);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const displayedCount =
    attachmentCount === undefined
      ? entries.length
      : attachmentCount +
        entries.filter((entry) => !entry.replacementForAttachmentId).length;
  const remainingSlots = MAX_ATTACHMENTS_PER_TRANSACTION - displayedCount;
  const imagePreviews: ImagePreview[] = [
    ...existingAttachments
      .filter((attachment) => attachment.mimeType.startsWith("image/"))
      .map((attachment) => {
        const replacement = entries.find(
          (entry) =>
            entry.replacementForAttachmentId === attachment.id,
        );
        return {
          id: `existing-${attachment.id}`,
          fileName: replacement?.file.name ?? attachment.fileName,
          src:
            replacement?.previewUrl ??
            `/api/attachments/${attachment.id}?preview=${previewVersion}`,
          isExisting: true,
          attachmentId: attachment.id,
        };
      }),
    ...entries.flatMap((entry) =>
      entry.previewUrl && !entry.replacementForAttachmentId
        ? [
            {
              id: entry.id,
              fileName: entry.file.name,
              src: entry.previewUrl,
              isExisting: false,
              entryId: entry.id,
            },
          ]
        : [],
    ),
  ];
  const selectedPreview =
    imagePreviews.find((preview) => preview.id === selectedPreviewId) ??
    imagePreviews[0] ??
    null;

  useEffect(() => {
    const previewUrls = previewUrlsRef.current;
    return () => {
      for (const previewUrl of previewUrls) {
        URL.revokeObjectURL(previewUrl);
      }
    };
  }, []);

  async function addFiles(incomingFiles: File[]) {
    if (!incomingFiles.length || isUploading) return;
    setErrorMessage(null);

    if (remainingSlots <= 0) {
      setErrorMessage(
        `You can attach up to ${MAX_ATTACHMENTS_PER_TRANSACTION} files per transaction.`,
      );
      return;
    }

    const accepted: PreviewEntry[] = [];
    for (const file of incomingFiles) {
      if (accepted.length >= remainingSlots) {
        setErrorMessage(
          `Only ${MAX_ATTACHMENTS_PER_TRANSACTION} files can be attached per transaction.`,
        );
        break;
      }

      const validationError = validateAttachmentFile(file);
      if (validationError) {
        setErrorMessage(validationError);
        continue;
      }

      const isImage = file.type.startsWith("image/");
      nextIdRef.current += 1;
      const previewUrl =
        !onFilesSelected && isImage ? URL.createObjectURL(file) : null;
      if (previewUrl) previewUrlsRef.current.add(previewUrl);
      accepted.push({
        id: `${file.name}-${file.size}-${file.lastModified}-${nextIdRef.current}`,
        file,
        previewUrl,
      });
    }

    if (!accepted.length) return;

    if (onFilesSelected) {
      try {
        await onFilesSelected(accepted.map((entry) => entry.file));
      } catch (error) {
        setErrorMessage(
          error instanceof Error
            ? error.message
            : "Unable to upload attachment.",
        );
      } finally {
        if (inputRef.current) inputRef.current.value = "";
      }
      return;
    }

    const nextEntries = [...entries, ...accepted];
    setEntries(nextEntries);
    syncInputFiles(
      inputRef.current,
      nextEntries
        .filter((entry) => !entry.replacementForAttachmentId)
        .map((entry) => entry.file),
    );
    syncInputFiles(
      replacementFormInputRef.current,
      nextEntries
        .filter((entry) => entry.replacementForAttachmentId)
        .map((entry) => entry.file),
    );
  }

  function removeEntry(entryId: string) {
    setErrorMessage(null);
    const target = entries.find((entry) => entry.id === entryId);
    if (target?.previewUrl) {
      previewUrlsRef.current.delete(target.previewUrl);
      URL.revokeObjectURL(target.previewUrl);
    }

    const nextEntries = entries.filter((entry) => entry.id !== entryId);
    setEntries(nextEntries);
    syncInputFiles(
      inputRef.current,
      nextEntries
        .filter((entry) => !entry.replacementForAttachmentId)
        .map((entry) => entry.file),
    );
    syncInputFiles(
      replacementFormInputRef.current,
      nextEntries
        .filter((entry) => entry.replacementForAttachmentId)
        .map((entry) => entry.file),
    );
    syncInputFiles(
      replacementFormInputRef.current,
      nextEntries
        .filter((entry) => entry.replacementForAttachmentId)
        .map((entry) => entry.file),
    );
  }

  function clearAll() {
    setErrorMessage(null);
    for (const entry of entries) {
      if (entry.previewUrl) {
        previewUrlsRef.current.delete(entry.previewUrl);
        URL.revokeObjectURL(entry.previewUrl);
      }
    }
    setEntries([]);
    syncInputFiles(inputRef.current, []);
    syncInputFiles(replacementFormInputRef.current, []);
  }

  function chooseReplacement() {
    if (!selectedPreview) return;
    replaceTargetRef.current = selectedPreview;
    setActionsOpen(false);
    replaceInputRef.current?.click();
  }

  async function replaceSelectedImage(file: File) {
    const target = replaceTargetRef.current;
    replaceTargetRef.current = null;
    if (!target) return;

    if (!file.type.startsWith("image/")) {
      setErrorMessage("Choose an image file to replace this preview.");
      return;
    }

    const validationError = validateAttachmentFile(file);
    if (validationError) {
      setErrorMessage(validationError);
      return;
    }

    setErrorMessage(null);

    if (target.isExisting) {
      if (!target.attachmentId) return;
      if (deferChanges) {
        const previewUrl = URL.createObjectURL(file);
        previewUrlsRef.current.add(previewUrl);
        const previousReplacement = entries.find(
          (entry) =>
            entry.replacementForAttachmentId === target.attachmentId,
        );
        if (previousReplacement?.previewUrl) {
          previewUrlsRef.current.delete(previousReplacement.previewUrl);
          URL.revokeObjectURL(previousReplacement.previewUrl);
        }
        const replacement: PreviewEntry = {
          id: `replacement-${target.attachmentId}`,
          file,
          previewUrl,
          replacementForAttachmentId: target.attachmentId,
        };
        const nextEntries = previousReplacement
          ? entries.map((entry) =>
              entry.replacementForAttachmentId === target.attachmentId
                ? replacement
                : entry,
            )
          : [...entries, replacement];
        setEntries(nextEntries);
        syncInputFiles(
          replacementFormInputRef.current,
          nextEntries
            .filter((entry) => entry.replacementForAttachmentId)
            .map((entry) => entry.file),
        );
        setSelectedPreviewId(`existing-${target.attachmentId}`);
        return;
      }
      if (!onReplaceExisting) return;
      const replacementId = await onReplaceExisting(target.attachmentId, file);
      if (replacementId) {
        setSelectedPreviewId(`existing-${replacementId}`);
        setPreviewVersion((version) => version + 1);
      }
      return;
    }

    const entry = entries.find((candidate) => candidate.id === target.entryId);
    if (!entry || !target.entryId) return;

    const previewUrl = URL.createObjectURL(file);
    previewUrlsRef.current.add(previewUrl);
    if (entry.previewUrl) {
      previewUrlsRef.current.delete(entry.previewUrl);
      URL.revokeObjectURL(entry.previewUrl);
    }

    const nextEntries = entries.map((candidate) =>
      candidate.id === entry.id
        ? { ...candidate, file, previewUrl }
        : candidate,
    );
    setEntries(nextEntries);
    syncInputFiles(
      inputRef.current,
      nextEntries
        .filter((candidate) => !candidate.replacementForAttachmentId)
        .map((candidate) => candidate.file),
    );
    setSelectedPreviewId(entry.id);
  }

  function deleteSelectedImage() {
    if (!selectedPreview) return;
    setActionsOpen(false);
    if (selectedPreview.isExisting) {
      if (selectedPreview.attachmentId) {
        onDeleteExisting?.(selectedPreview.attachmentId);
        const nextEntries = entries.filter(
          (entry) =>
            entry.replacementForAttachmentId !== selectedPreview.attachmentId,
        );
        if (nextEntries.length !== entries.length) {
          const removedEntry = entries.find(
            (entry) =>
              entry.replacementForAttachmentId ===
              selectedPreview.attachmentId,
          );
          if (removedEntry?.previewUrl) {
            previewUrlsRef.current.delete(removedEntry.previewUrl);
            URL.revokeObjectURL(removedEntry.previewUrl);
          }
          setEntries(nextEntries);
          syncInputFiles(
            replacementFormInputRef.current,
            nextEntries
              .filter((entry) => entry.replacementForAttachmentId)
              .map((entry) => entry.file),
          );
        }
      }
      return;
    }
    if (selectedPreview.entryId) removeEntry(selectedPreview.entryId);
  }

  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center justify-between gap-2">
        <Label htmlFor={id}>
          <Paperclip aria-hidden="true" className="size-3.5 text-muted-foreground" />
          <span>Receipts & images</span>
          <span className="text-xs font-normal text-muted-foreground">
            ({displayedCount}/{MAX_ATTACHMENTS_PER_TRANSACTION})
          </span>
        </Label>
        {entries.length > 0 ? (
          <button
            className="inline-flex items-center gap-1 text-xs font-medium text-muted-foreground hover:text-foreground"
            onClick={clearAll}
            type="button"
          >
            <X aria-hidden="true" className="size-3" />
            Clear all
          </button>
        ) : null}
      </div>

      <div
        className={cn(
          "group relative aspect-square w-full overflow-hidden rounded-2xl",
          selectedPreview ? "border border-border bg-background" : "",
        )}
        onDragEnter={(event) => {
          event.preventDefault();
          event.stopPropagation();
          setIsDragging(true);
        }}
        onDragLeave={(event) => {
          event.preventDefault();
          event.stopPropagation();
          if (event.currentTarget.contains(event.relatedTarget as Node | null)) {
            return;
          }
          setIsDragging(false);
        }}
        onDragOver={(event) => {
          event.preventDefault();
          event.stopPropagation();
          setIsDragging(true);
        }}
        onDrop={(event) => {
          event.preventDefault();
          event.stopPropagation();
          setIsDragging(false);
          void addFiles(Array.from(event.dataTransfer.files ?? []));
        }}
      >
        <Label
          className={cn(
            "relative flex size-full cursor-pointer flex-col items-center justify-center gap-0 overflow-hidden rounded-2xl border border-dashed p-5 text-center transition-colors focus-within:ring-2 focus-within:ring-ring",
            isDragging
              ? "border-primary bg-primary-muted/40"
              : isUploading || remainingSlots <= 0
                ? "cursor-not-allowed border-input bg-background/60"
                : selectedPreview
                  ? "border-transparent"
                  : "border-input bg-background/60 hover:bg-surface-hover/60",
          )}
          htmlFor={id}
        >
          {selectedPreview ? (
            <>
              <Image
                alt={selectedPreview.fileName}
                className="object-cover"
                fill
                sizes="(max-width: 768px) 100vw, 50vw"
                src={selectedPreview.src}
                unoptimized
              />
              <span className="absolute inset-x-0 bottom-0 bg-background/85 px-3 py-2 text-center text-[11px] text-foreground">
                {isUploading
                  ? "Uploading image..."
                  : isDragging
                    ? "Drop files here"
                    : remainingSlots <= 0
                      ? "Maximum attachments reached"
                      : "Drag & drop or click to add files"}
              </span>
            </>
          ) : (
            <>
              <span className="grid size-11 place-items-center rounded-xl bg-primary-muted text-primary">
                {isUploading || isDragging ? (
                  <Upload aria-hidden="true" className="size-5" />
                ) : (
                  <ImagePlus aria-hidden="true" className="size-5" />
                )}
              </span>
              <p className="mt-3 text-sm font-medium text-foreground">
                {isUploading
                  ? "Uploading files..."
                  : remainingSlots <= 0
                    ? "All attachment slots are used"
                    : isDragging
                      ? "Drop files here"
                      : "Drag & drop images or click to browse"}
              </p>
              <p className="mt-1 text-xs text-muted-foreground">
                JPEG, PNG, WebP, or PDF · Max 5 MB each
              </p>
            </>
          )}
          <Input
            accept="image/jpeg,image/png,image/webp,application/pdf"
            className="sr-only h-px w-px min-w-0 -m-px p-0"
            disabled={isUploading || remainingSlots <= 0}
            id={id}
            multiple
            name={onFilesSelected ? undefined : name}
            onChange={(event) =>
              void addFiles(Array.from(event.target.files ?? []))
            }
            ref={inputRef}
            type="file"
          />
        </Label>

        {selectedPreview ? (
          <Popover onOpenChange={setActionsOpen} open={actionsOpen}>
            <PopoverTrigger
              render={
                <Button
                  aria-label={`Actions for ${selectedPreview.fileName}`}
                  className="absolute right-2 top-2 z-10 size-9 bg-background/90 text-foreground opacity-100 transition-opacity md:opacity-0 md:group-hover:opacity-100 md:focus-within:opacity-100"
                  disabled={isUploading}
                  size="icon"
                  type="button"
                  variant="ghost"
                />
              }
            >
              <MoreHorizontal aria-hidden="true" className="size-5" />
            </PopoverTrigger>
            <PopoverContent align="end" className="w-40 min-w-40 gap-1 p-1">
              <Button
                className="w-full justify-start"
                disabled={
                  isUploading ||
                  (selectedPreview.isExisting &&
                    !deferChanges &&
                    !onReplaceExisting)
                }
                onClick={chooseReplacement}
                type="button"
                variant="ghost"
              >
                <Pencil aria-hidden="true" />
                Replace image
              </Button>
              <Button
                className="w-full justify-start text-destructive hover:text-destructive"
                disabled={isUploading || deletingAttachmentId === selectedPreview.attachmentId}
                onClick={deleteSelectedImage}
                type="button"
                variant="ghost"
              >
                <Trash2 aria-hidden="true" />
                Delete image
              </Button>
            </PopoverContent>
          </Popover>
        ) : null}

      </div>

      {errorMessage ? (
        <p className="text-xs text-destructive" role="alert">
          {errorMessage}
        </p>
      ) : null}

      <Input
        accept="image/jpeg,image/png,image/webp"
        className="sr-only h-px w-px min-w-0 -m-px p-0"
        onChange={(event) => {
          const file = event.target.files?.[0];
          if (file) void replaceSelectedImage(file);
          event.target.value = "";
        }}
        ref={replaceInputRef}
        tabIndex={-1}
        type="file"
      />
      {deferChanges ? (
        <>
          <Input
            className="sr-only h-px w-px min-w-0 -m-px p-0"
            multiple
            name="replacementFiles"
            ref={replacementFormInputRef}
            tabIndex={-1}
            type="file"
          />
          {entries
            .filter((entry) => entry.replacementForAttachmentId)
            .map((entry) => (
              <input
                key={entry.replacementForAttachmentId}
                name="replacementAttachmentIds"
                type="hidden"
                value={entry.replacementForAttachmentId}
              />
            ))}
        </>
      ) : null}

      {imagePreviews.length > 0 ? (
        <ul aria-label="Image previews" className="flex flex-wrap gap-2">
          {imagePreviews.map((preview) => (
            <li className="relative" key={preview.id}>
              <button
                aria-label={`Preview ${preview.fileName}`}
                aria-pressed={selectedPreview?.id === preview.id}
                className={cn(
                  "relative block size-11 overflow-hidden rounded-lg border bg-background focus-visible:ring-2 focus-visible:ring-ring",
                  selectedPreview?.id === preview.id
                    ? "border-primary ring-2 ring-primary/40"
                    : "border-border",
                )}
                onClick={() => setSelectedPreviewId(preview.id)}
                title={preview.fileName}
                type="button"
              >
                <Image
                  alt=""
                  className="object-cover"
                  fill
                  sizes="44px"
                  src={preview.src}
                  unoptimized
                />
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <div className="flex min-h-11 w-full items-center justify-center rounded-lg border border-dashed border-border bg-background/40 px-3 text-center text-xs text-muted-foreground">
          Preview akan tampil di sini
        </div>
      )}

      {entries.some((entry) => !entry.previewUrl) ? (
        <ul aria-label="Selected files" className="space-y-2">
          {entries
            .filter((entry) => !entry.previewUrl)
            .map((entry) => (
              <li
                className="flex items-center gap-3 rounded-xl border border-border bg-background p-2.5"
                key={entry.id}
              >
                <span className="grid size-12 shrink-0 place-items-center rounded-lg border border-border bg-surface-elevated text-muted-foreground">
                  <FileText aria-hidden="true" className="size-5" />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-xs font-medium text-foreground">
                    {entry.file.name}
                  </p>
                  <p className="mt-0.5 text-[11px] text-muted-foreground">
                    {formatBytes(entry.file.size)}
                  </p>
                </div>
                <Button
                  aria-label={`Remove ${entry.file.name}`}
                  className="size-8 shrink-0 text-muted-foreground hover:text-destructive"
                  onClick={() => removeEntry(entry.id)}
                  size="icon-sm"
                  type="button"
                  variant="ghost"
                >
                  <Trash2 aria-hidden="true" className="size-4" />
                </Button>
              </li>
            ))}
        </ul>
      ) : null}
    </div>
  );
}
