import Link from "next/link";
import type { AttachmentItem } from "@/components/custom-ui/financial/transaction-attachments";
import { FinanceEmptyState } from "@/components/custom-ui/feedback/finance-empty-state";
import { TransactionCalendar } from "@/components/custom-ui/financial/transaction-calendar";
import {
  DesktopTransactionFilters,
  MobileTransactionControls,
} from "@/components/custom-ui/financial/transaction-filters";
import { TransactionListItem } from "@/components/custom-ui/financial/transaction-list-item";
import { TransactionModal } from "@/components/custom-ui/financial/transaction-modal";
import { Plus, ReceiptText } from "lucide-react";
import { MobilePageHeaderPortal } from "@/components/custom-ui/app-shell/mobile-page-header-portal";
import type {
  getAccounts,
  getBudgets,
  getCategories,
  getTransactions,
} from "@/infrastructure/database/repositories/finance-repository";

type AccountList = Awaited<ReturnType<typeof getAccounts>>;
type CategoryList = Awaited<ReturnType<typeof getCategories>>;
type BudgetList = Awaited<ReturnType<typeof getBudgets>>;
type TransactionList = Awaited<ReturnType<typeof getTransactions>>;

export function TransactionsView({
  accounts,
  categories,
  budgets,
  transactions,
  attachmentsByTransaction,
  selectedDate,
  query,
  type,
  accountId,
  categoryId,
  sort,
  page,
  total,
}: {
  accounts: AccountList;
  categories: CategoryList;
  budgets: BudgetList;
  transactions: TransactionList;
  attachmentsByTransaction: Record<string, AttachmentItem[]>;
  selectedDate: string;
  query: string;
  type: string;
  accountId: string;
  categoryId: string;
  sort: "newest" | "oldest" | "amount_desc" | "amount_asc";
  page: number;
  total: number;
}) {
  const dateLabel = new Intl.DateTimeFormat("id-ID", {
    day: "numeric",
    month: "long",
    timeZone: "UTC",
    weekday: "long",
    year: "numeric",
  }).format(new Date(`${selectedDate}T00:00:00.000Z`));
  const filterParams = new URLSearchParams();
  if (query) filterParams.set("q", query);
  if (type) filterParams.set("type", type);
  if (accountId) filterParams.set("account", accountId);
  if (categoryId) filterParams.set("category", categoryId);
  if (sort !== "newest") filterParams.set("sort", sort);

  function getPageHref(targetPage: number) {
    const params = new URLSearchParams(filterParams);
    params.set("date", selectedDate);
    params.set("page", String(targetPage));
    return `/transactions?${params.toString()}`;
  }

  return (
    <main className="mx-auto w-full max-w-7xl px-4 pb-24 pt-4 sm:px-7 lg:px-10 lg:pb-10 lg:pt-10">
      <MobilePageHeaderPortal
        action={
          <TransactionModal
            accounts={accounts}
            budgets={budgets}
            categories={categories}
            triggerClassName="size-10 min-h-10 rounded-xl p-0"
            triggerContent={
              <>
                <Plus aria-hidden="true" className="size-4" />
                <span className="sr-only">Add transaction</span>
              </>
            }
          />
        }
        description="Every movement, traceable"
        icon="transactions"
        title="Transactions"
      />
      <header className="hidden flex-wrap items-end justify-between gap-4 lg:flex">
        <div>
          <p className="text-sm text-muted-foreground">
            Every movement, traceable
          </p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight sm:text-3xl">
            Transactions
          </h1>
        </div>
        <TransactionModal
          accounts={accounts}
          budgets={budgets}
          categories={categories}
          triggerClassName="min-h-11 gap-2 rounded-xl px-4 text-sm font-medium"
        />
      </header>

      <div className="mt-0 grid gap-8 lg:mt-7 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <div className="min-w-0">
          <section
            aria-label="Select transaction date"
            className="h-fit w-full rounded-2xl border border-border bg-surface p-3"
          >
            <TransactionCalendar
              filterParams={filterParams.toString()}
              selectedDate={selectedDate}
            />
          </section>

          <section
            aria-labelledby="transaction-list-heading"
            className="mt-8 min-w-0"
          >
            <h2 className="sr-only" id="transaction-list-heading">
              Transactions on {dateLabel}
            </h2>
            <MobileTransactionControls
              accountId={accountId}
              accounts={accounts}
              categories={categories}
              categoryId={categoryId}
              query={query}
              selectedDate={selectedDate}
              sort={sort}
              type={type}
            />

            {transactions.length ? (
              <ul className="divide-y divide-border">
                {transactions.map((transaction) => (
                  <li key={transaction.id}>
                    <TransactionListItem
                      accounts={accounts}
                      budgets={budgets}
                      attachments={
                        attachmentsByTransaction[transaction.id] ?? []
                      }
                      categories={categories}
                      transaction={transaction}
                    />
                  </li>
                ))}
              </ul>
            ) : (
              <FinanceEmptyState
                className="mt-4"
                description="Change the date or filters, or add a transaction to start building your history."
                headingLevel={3}
                icon={ReceiptText}
                title="No transactions match these filters"
              />
            )}

            {total > 50 ? (
              <div className="mt-4 flex items-center justify-between gap-3 text-sm">
                <p className="text-muted-foreground">
                  Page {page} · {Math.min(total, page * 50)} of {total}
                </p>
                <div className="flex gap-2">
                  {page > 1 ? (
                    <Link
                      className="inline-flex min-h-10 items-center rounded-lg border border-border px-3 font-medium hover:bg-surface-hover focus-visible:outline-2 focus-visible:outline-ring"
                      href={getPageHref(page - 1)}
                    >
                      Previous
                    </Link>
                  ) : null}
                  {page * 50 < total ? (
                    <Link
                      className="inline-flex min-h-10 items-center rounded-lg border border-border px-3 font-medium hover:bg-surface-hover focus-visible:outline-2 focus-visible:outline-ring"
                      href={getPageHref(page + 1)}
                    >
                      Next
                    </Link>
                  ) : null}
                </div>
              </div>
            ) : null}
          </section>
        </div>

        <DesktopTransactionFilters
          accountId={accountId}
          accounts={accounts}
          categories={categories}
          categoryId={categoryId}
          query={query}
          selectedDate={selectedDate}
          sort={sort}
          type={type}
        />
      </div>
    </main>
  );
}
