import {
  ArrowDownLeft,
  ArrowLeftRight,
  ArrowUpRight,
  FileText,
  SlidersHorizontal,
} from "lucide-react";
import Image from "next/image";
import type { ComponentProps } from "react";
import { TransactionModal } from "@/components/custom-ui/financial/transaction-modal";
import type { AttachmentItem } from "@/components/custom-ui/financial/transaction-attachments";
import { formatDate, formatMoney } from "@/lib/format-money";

type ModalProps = ComponentProps<typeof TransactionModal>;
type TransactionFields = NonNullable<ModalProps["transaction"]>;

export type TransactionListItemData = TransactionFields & {
  accountName: string;
  categoryName: string | null;
  currency: string;
  destinationAccountName: string | null;
};

const transactionLabels: Record<string, string> = {
  income: "Income",
  expense: "Expense",
  transfer: "Transfer",
  adjustment: "Adjustment",
};

const transactionColors: Record<string, string> = {
  income: "text-income",
  expense: "text-expense",
  transfer: "text-transfer",
  adjustment: "text-muted-foreground",
};

const transactionIconStyles: Record<string, string> = {
  income: "bg-primary-muted text-income",
  expense: "bg-destructive/10 text-expense",
  transfer: "bg-surface-elevated text-transfer",
  adjustment: "bg-surface-elevated text-muted-foreground",
};

function TransactionTypeIcon({ type }: { type: string }) {
  switch (type) {
    case "income":
      return <ArrowDownLeft aria-hidden="true" className="size-5" />;
    case "expense":
      return <ArrowUpRight aria-hidden="true" className="size-5" />;
    case "transfer":
      return <ArrowLeftRight aria-hidden="true" className="size-5" />;
    default:
      return <SlidersHorizontal aria-hidden="true" className="size-5" />;
  }
}

function getAmountPrefix(
  transaction: TransactionListItemData,
  accountContextId?: string,
) {
  if (transaction.type === "income") return "+";
  if (transaction.type === "expense") return "−";
  if (transaction.type === "adjustment") {
    return transaction.adjustmentDirection === "increase" ? "+" : "−";
  }
  if (transaction.type === "transfer" && accountContextId) {
    return transaction.destinationAccountId === accountContextId ? "+" : "−";
  }
  return "";
}

function TransactionLeadingVisual({
  attachment,
  type,
}: {
  attachment?: AttachmentItem;
  type: string;
}) {
  if (attachment?.mimeType.startsWith("image/")) {
    return (
      <Image
        alt={attachment.fileName}
        className="size-11 shrink-0 rounded-xl border border-border object-cover"
        height={44}
        src={`/api/attachments/${attachment.id}`}
        unoptimized
        width={44}
      />
    );
  }

  return (
    <span
      className={`grid size-11 shrink-0 place-items-center rounded-xl ${
        attachment
          ? "bg-surface-elevated text-muted-foreground"
          : (transactionIconStyles[type] ?? transactionIconStyles.adjustment)
      }`}
    >
      {attachment ? (
        <FileText aria-hidden="true" className="size-5" />
      ) : (
        <TransactionTypeIcon type={type} />
      )}
    </span>
  );
}

export function TransactionListItem({
  transaction,
  accounts,
  categories,
  budgets = [],
  attachments = [],
  accountContextId,
  onModalOpenChange,
  onSuccess,
}: {
  transaction: TransactionListItemData;
  accounts: ModalProps["accounts"];
  categories: ModalProps["categories"];
  budgets?: ModalProps["budgets"];
  attachments?: AttachmentItem[];
  accountContextId?: string;
  onModalOpenChange?: (open: boolean) => void;
  onSuccess?: () => void;
}) {
  const imageOrFirstAttachment =
    attachments.find((attachment) =>
      attachment.mimeType.startsWith("image/"),
    ) ?? attachments[0];
  const categoryLabel =
    transaction.categoryName ??
    transactionLabels[transaction.type] ??
    "Transaction";
  const accountLabel = transaction.destinationAccountName
    ? `${transaction.accountName} → ${transaction.destinationAccountName}`
    : transaction.accountName;
  const amountPrefix = getAmountPrefix(transaction, accountContextId);

  return (
    <TransactionModal
      accounts={accounts}
      attachments={attachments}
      budgets={budgets}
      categories={categories}
      onOpenChange={onModalOpenChange}
      onSuccess={onSuccess}
      transaction={transaction}
      triggerClassName="h-auto min-h-0 w-full justify-start whitespace-normal rounded-lg px-0 py-0 text-left hover:bg-transparent active:translate-y-0"
      triggerContent={
        <span className="flex w-full min-w-0 items-center gap-3 py-3">
          <TransactionLeadingVisual
            attachment={imageOrFirstAttachment}
            type={transaction.type}
          />
          <span className="min-w-0 flex-1 text-left">
            <span className="block truncate text-sm font-semibold text-foreground">
              {categoryLabel}
            </span>
            {transaction.description ? (
              <span className="mt-0.5 block truncate text-xs text-muted-foreground">
                {transaction.description}
              </span>
            ) : null}
            <span className="mt-0.5 block truncate text-xs text-muted-foreground">
              {accountLabel}
            </span>
          </span>
          <span className="shrink-0 text-right">
            <span
              className={`block text-sm font-semibold tabular-nums ${
                transactionColors[transaction.type] ??
                transactionColors.adjustment
              }`}
            >
              {amountPrefix}
              {formatMoney(transaction.amount, transaction.currency)}
            </span>
            <span className="mt-1 block text-xs text-muted-foreground">
              {formatDate(transaction.occurredAt)}
            </span>
          </span>
        </span>
      }
      triggerVariant="ghost"
    />
  );
}
