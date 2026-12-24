"use client";

import { Archive, ArchiveRestore, ReceiptText } from "lucide-react";
import {
  archiveAccountAction,
  restoreAccountAction,
  type AccountDetailData,
} from "@/app/(app)/actions";
import { AccountModal } from "@/components/custom-ui/financial/account-modal";
import { TransactionListItem } from "@/components/custom-ui/financial/transaction-list-item";
import { FinanceActionForm } from "@/components/custom-ui/feedback/finance-action-form";
import { FinanceEmptyState } from "@/components/custom-ui/feedback/finance-empty-state";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { SheetFooter } from "@/components/ui/sheet";
import { formatMoney } from "@/lib/format-money";

export function AccountDetailSheetContent({
  data,
  onDataChange,
  onModalOpenChange,
}: {
  data: AccountDetailData;
  onDataChange?: () => void;
  onModalOpenChange?: (open: boolean) => void;
}) {
  const { account, transactions, accounts, budgets, categories, attachmentsByTransaction } =
    data;

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="min-h-0 flex-1 space-y-6 overflow-y-auto px-5 py-5">
        <section
          aria-label="Account overview"
          className="border-b border-border pb-6"
        >
          <div>
            <p className="text-sm capitalize text-muted-foreground">
              {account.type} | {account.currency}
              {account.isArchived ? " | Archived" : ""}
            </p>
            <p className="mt-5 text-xs font-medium uppercase tracking-wide text-muted-foreground">
              Current balance
            </p>
            <p className="mt-2 text-3xl font-semibold tabular-nums text-foreground">
              {formatMoney(account.balance, account.currency)}
            </p>
            <p className="mt-2 text-sm text-muted-foreground">
              Initial balance:{" "}
              {formatMoney(account.initialBalance, account.currency)}
            </p>
          </div>
        </section>

        <section aria-labelledby="account-activity-heading">
          <h2 className="text-lg font-semibold" id="account-activity-heading">
            Account activity
          </h2>
          {transactions.length ? (
            <ul className="mt-4 divide-y divide-border rounded-2xl border border-border bg-background px-4">
              {transactions.map((transaction) => (
                <li key={transaction.id}>
                  <TransactionListItem
                    accountContextId={account.id}
                    accounts={accounts}
                    budgets={budgets}
                    attachments={attachmentsByTransaction[transaction.id] ?? []}
                    categories={categories}
                    onModalOpenChange={onModalOpenChange}
                    onSuccess={onDataChange}
                    transaction={transaction}
                  />
                </li>
              ))}
            </ul>
          ) : (
            <FinanceEmptyState
              className="mt-4"
              description="Transactions recorded for this account will appear here."
              headingLevel={3}
              icon={ReceiptText}
              title="No account activity yet"
            />
          )}
        </section>
      </div>

      <SheetFooter className="shrink-0 border-t border-border bg-surface px-5 py-4">
        <div
          className={
            account.isArchived
              ? "grid w-full grid-cols-1 gap-2"
              : "grid w-full grid-cols-2 gap-2"
          }
        >
          {!account.isArchived ? (
            <AccountModal
              account={account}
              defaultCurrency={account.currency}
              onOpenChange={onModalOpenChange}
              onSuccess={onDataChange}
              triggerClassName="h-auto min-h-10 w-full gap-2 whitespace-normal px-2 text-xs"
            />
          ) : null}
          <FinanceActionForm
            action={account.isArchived ? restoreAccountAction : archiveAccountAction}
            className="min-w-0"
            onSuccess={onDataChange}
          >
            <Input name="accountId" type="hidden" value={account.id} />
            <Button
              className="h-auto min-h-10 w-full gap-2 whitespace-normal px-2 text-xs"
              type="submit"
              variant="outline"
            >
              {account.isArchived ? (
                <ArchiveRestore aria-hidden="true" className="size-4" />
              ) : (
                <Archive aria-hidden="true" className="size-4" />
              )}
              {account.isArchived ? "Restore account" : "Archive account"}
            </Button>
          </FinanceActionForm>
        </div>
      </SheetFooter>
    </div>
  );
}
