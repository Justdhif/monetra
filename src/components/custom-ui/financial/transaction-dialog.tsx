"use client";

import { Plus } from "lucide-react";
import {
  type ComponentProps,
  type ReactNode,
  useCallback,
  useState,
} from "react";
import {
  TransactionAttachments,
  type AttachmentItem,
} from "@/components/custom-ui/financial/transaction-attachments";
import { TransactionDeleteButton } from "@/components/custom-ui/financial/transaction-delete-button";
import { TransactionForm } from "@/components/custom-ui/financial/transaction-form";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";

type FormProps = ComponentProps<typeof TransactionForm>;

export function TransactionDialog({
  accounts,
  categories,
  budgets,
  transaction,
  attachments = [],
  triggerLabel,
  triggerContent,
  triggerVariant = "default",
  triggerClassName,
  showPlusIcon = !transaction,
  onOpenChange,
  onSuccess,
}: {
  accounts: FormProps["accounts"];
  categories: FormProps["categories"];
  budgets: FormProps["budgets"];
  transaction?: FormProps["transaction"];
  attachments?: AttachmentItem[];
  triggerLabel?: string;
  triggerContent?: ReactNode;
  triggerVariant?: "default" | "outline" | "ghost";
  triggerClassName?: string;
  showPlusIcon?: boolean;
  onOpenChange?: (open: boolean) => void;
  onSuccess?: () => void;
}) {
  const [open, setOpen] = useState(false);
  const handleOpenChange = useCallback(
    (nextOpen: boolean) => {
      setOpen(nextOpen);
      onOpenChange?.(nextOpen);
    },
    [onOpenChange],
  );
  const handleSuccess = useCallback(() => {
    handleOpenChange(false);
    onSuccess?.();
  }, [handleOpenChange, onSuccess]);

  const attachmentPanel = transaction ? (
    <TransactionAttachments
      initialAttachments={attachments}
      key={attachments.map((attachment) => attachment.id).join(":")}
      transactionId={transaction.id}
    />
  ) : undefined;

  return (
    <Dialog onOpenChange={handleOpenChange} open={open}>
      <DialogTrigger
        render={
          <Button
            className={triggerClassName}
            type="button"
            variant={triggerVariant}
          />
        }
      >
        {triggerContent ?? (
          <>
            {showPlusIcon ? (
              <Plus aria-hidden="true" className="size-4" />
            ) : null}
            {triggerLabel ?? (transaction ? "Manage" : "Add transaction")}
          </>
        )}
      </DialogTrigger>

      <DialogContent className="max-h-[90dvh] overflow-y-auto rounded-2xl border border-border bg-surface p-6 sm:max-w-4xl lg:max-w-5xl">
        <DialogHeader>
          <DialogTitle className="text-lg font-semibold text-foreground">
            {transaction ? "Manage transaction" : "Record activity"}
          </DialogTitle>
          <DialogDescription>
            {transaction
              ? "Update details, manage attachments, or remove this entry."
              : "Transfers move money between accounts and are excluded from cash flow."}
          </DialogDescription>
        </DialogHeader>

        <TransactionForm
          accounts={accounts}
          budgets={budgets}
          categories={categories}
          deleteSlot={
            transaction ? (
              <TransactionDeleteButton
                label={transaction.description || transaction.type}
                transactionId={transaction.id}
              />
            ) : undefined
          }
          onSuccess={handleSuccess}
          rightSlot={attachmentPanel}
          transaction={transaction}
        />
      </DialogContent>
    </Dialog>
  );
}
