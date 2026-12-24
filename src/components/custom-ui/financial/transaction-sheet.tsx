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
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";

type FormProps = ComponentProps<typeof TransactionForm>;

export function TransactionSheet({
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
    <Sheet onOpenChange={handleOpenChange} open={open}>
      <SheetTrigger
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
      </SheetTrigger>

      <SheetContent className="gap-0 bg-surface p-0" side="bottom">
        <SheetHeader className="shrink-0 border-b border-border px-5 pb-3 pt-1">
          <SheetTitle>
            {transaction ? "Manage transaction" : "Record activity"}
          </SheetTitle>
          <SheetDescription>
            {transaction
              ? "Update details, manage attachments, or remove this entry."
              : "Transfers move money between accounts and are excluded from cash flow."}
          </SheetDescription>
        </SheetHeader>

        <TransactionForm
          accounts={accounts}
          budgets={budgets}
          categories={categories}
          deleteSlot={
            transaction ? (
              <TransactionDeleteButton
                buttonClassName="whitespace-normal px-2 text-xs"
                label={transaction.description || transaction.type}
                transactionId={transaction.id}
              />
            ) : undefined
          }
          fixedFooter
          onSuccess={handleSuccess}
          rightSlot={attachmentPanel}
          transaction={transaction}
        />
      </SheetContent>
    </Sheet>
  );
}
