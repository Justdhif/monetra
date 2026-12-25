"use client";

import { ReceiptText } from "lucide-react";
import { TransactionListItem } from "@/components/custom-ui/financial/transaction-list-item";
import { FinanceEmptyState } from "@/components/custom-ui/feedback/finance-empty-state";
import { formatMoney } from "@/lib/format-money";
import type { AccountDetailData } from "@/infrastructure/database/repositories/finance-repository";

const accountTypeLabels: Record<string, string> = {
  bank: "Bank",
  cash: "Cash",
  ewallet: "E-wallet",
  savings: "Savings",
  other: "Other",
};

export function AccountDetailContent({
  data,
  onDataChange,
}: {
  data: AccountDetailData;
  onDataChange?: () => void;
}) {
  const {
    account,
    transactions,
    accounts,
    budgets,
    categories,
    attachmentsByTransaction,
  } = data;

  return (
    <div className="space-y-6 px-4 py-5 sm:px-5">
      <section
        aria-label="Account balance"
        className="border-b border-border pb-6"
      >
        <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
          Current balance
        </p>
        <p className="mt-2 text-3xl font-semibold tabular-nums text-foreground">
          {formatMoney(account.balance, account.currency)}
        </p>
        <p className="mt-2 text-sm text-muted-foreground">
          Initial balance:{" "}
          {formatMoney(account.initialBalance, account.currency)}
        </p>
      </section>

      <section aria-labelledby="account-information-heading">
        <h2
          className="text-lg font-semibold"
          id="account-information-heading"
        >
          Account information
        </h2>
        <dl className="mt-3 grid grid-cols-2 gap-3 rounded-2xl border border-border bg-surface p-4 text-sm">
          <div>
            <dt className="text-xs text-muted-foreground">Type</dt>
            <dd className="mt-1 font-medium">
              {accountTypeLabels[account.type] ?? "Other"}
            </dd>
          </div>
          <div>
            <dt className="text-xs text-muted-foreground">Currency</dt>
            <dd className="mt-1 font-medium">{account.currency}</dd>
          </div>
          <div>
            <dt className="text-xs text-muted-foreground">Status</dt>
            <dd className="mt-1 font-medium">
              {account.isArchived ? "Archived" : "Active"}
            </dd>
          </div>
        </dl>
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
  );
}
