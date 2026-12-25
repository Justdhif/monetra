import { Plus, WalletCards } from "lucide-react";
import { AccountManagementSheet } from "@/components/custom-ui/financial/account-management-sheet";
import { AccountModal } from "@/components/custom-ui/financial/account-modal";
import { AccountTypeIcon } from "@/components/custom-ui/financial/account-type-icon";
import { MobilePageHeaderPortal } from "@/components/custom-ui/app-shell/mobile-page-header-portal";
import { FinanceEmptyState } from "@/components/custom-ui/feedback/finance-empty-state";
import type { getAccounts } from "@/infrastructure/database/repositories/finance-repository";
import { formatMoney } from "@/lib/format-money";

type AccountList = Awaited<ReturnType<typeof getAccounts>>;

const accountTypeLabels: Record<string, string> = {
  bank: "Bank",
  cash: "Cash",
  ewallet: "E-wallet",
  savings: "Savings",
  other: "Other",
};

export function AccountsView({
  accounts,
  defaultCurrency,
}: {
  accounts: AccountList;
  defaultCurrency: string;
}) {
  const formattedAccounts = accounts.map((account) => ({
    ...account,
    formattedBalance: formatMoney(account.balance, account.currency),
  }));
  const activeAccounts = formattedAccounts.filter(
    (account) => !account.isArchived,
  );
  const archivedAccounts = formattedAccounts.filter(
    (account) => account.isArchived,
  );

  function renderAccountList(
    items: typeof formattedAccounts,
    sectionLabel: string,
  ) {
    return (
      <ul
        aria-label={sectionLabel}
        className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3"
      >
        {items.map((account) => (
          <li key={account.id}>
            <AccountManagementSheet
              accounts={formattedAccounts}
              defaultCurrency={defaultCurrency}
              initialAccountId={account.id}
              triggerClassName="h-auto min-h-0 w-full justify-start gap-3 whitespace-normal rounded-2xl border border-border bg-surface px-4 py-4 text-left hover:bg-surface-hover active:translate-y-0"
              triggerContent={
                <>
                  <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-surface-elevated text-primary">
                    <AccountTypeIcon type={account.type} />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-semibold text-foreground">
                      {account.name}
                    </span>
                    <span className="mt-1 block text-xs text-muted-foreground">
                      {accountTypeLabels[account.type] ?? "Other"} ·{" "}
                      {account.currency}
                      {account.isArchived ? " · Archived" : ""}
                    </span>
                    <span className="mt-2 block truncate text-base font-semibold tabular-nums text-foreground">
                      {account.formattedBalance}
                    </span>
                  </span>
                </>
              }
            />
          </li>
        ))}
      </ul>
    );
  }

  return (
    <main className="mx-auto w-full max-w-7xl px-4 pb-24 pt-4 sm:px-7 lg:px-10 lg:pb-10 lg:pt-10">
      <MobilePageHeaderPortal
        action={
          <AccountModal
            defaultCurrency={defaultCurrency}
            triggerClassName="size-10 min-h-10 rounded-xl p-0"
            triggerContent={
              <>
                <Plus aria-hidden="true" className="size-4" />
                <span className="sr-only">Add account</span>
              </>
            }
          />
        }
      />
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-sm text-muted-foreground">
            Manage accounts and balances
          </p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight sm:text-3xl">
            Accounts
          </h1>
        </div>
        <div className="hidden lg:block">
          <AccountModal
            defaultCurrency={defaultCurrency}
            triggerClassName="min-h-11 gap-2 rounded-xl px-4"
          />
        </div>
      </header>

      <div className="mt-7 space-y-8">
        {activeAccounts.length ? (
          <section aria-labelledby="active-accounts-heading">
            <h2
              className="mb-3 text-sm font-medium text-muted-foreground"
              id="active-accounts-heading"
            >
              Active accounts · {activeAccounts.length}
            </h2>
            {renderAccountList(activeAccounts, "Active accounts")}
          </section>
        ) : (
          <FinanceEmptyState
            className="max-w-2xl"
            description={
              archivedAccounts.length
                ? "All accounts are archived. Restore one from its details or add a new account."
                : "Add an account to see its balance and track your financial activity."
            }
            icon={WalletCards}
            title={archivedAccounts.length ? "No active accounts" : "No accounts yet"}
          />
        )}

        {archivedAccounts.length ? (
          <section aria-labelledby="archived-accounts-heading">
            <h2
              className="mb-3 text-sm font-medium text-muted-foreground"
              id="archived-accounts-heading"
            >
              Archived accounts · {archivedAccounts.length}
            </h2>
            {renderAccountList(archivedAccounts, "Archived accounts")}
          </section>
        ) : null}
      </div>
    </main>
  );
}
