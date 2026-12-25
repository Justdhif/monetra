"use client";

import {
  Eye,
  EyeOff,
  WalletCards,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { AccountModal } from "@/components/custom-ui/financial/account-modal";
import { AccountTypeIcon } from "@/components/custom-ui/financial/account-type-icon";
import { FinanceEmptyState } from "@/components/custom-ui/feedback/finance-empty-state";
import { Button } from "@/components/ui/button";

function maskFormattedAmount(formatted: string): string {
  const spaceIndex = formatted.indexOf(" ");
  if (spaceIndex === -1) {
    return formatted.replace(/\S/g, "•");
  }

  const symbol = formatted.slice(0, spaceIndex);
  const amountPart = formatted.slice(spaceIndex + 1);
  return `${symbol} ${amountPart.replace(/./g, "•")}`;
}

export function BalanceVisibilityCard({
  balances,
  netCashFlow,
  accounts,
  managementAccounts,
  defaultCurrency,
}: {
  balances: { currency: string; formatted: string }[];
  netCashFlow: {
    currency: string;
    formatted: string;
    isPositive: boolean;
    isNegative: boolean;
  }[];
  accounts: {
    id: string;
    name: string;
    type: string;
    currency: string;
    formattedBalance: string;
  }[];
  managementAccounts: {
    id: string;
    name: string;
    type: string;
    currency: string;
    isArchived: boolean;
    formattedBalance: string;
  }[];
  defaultCurrency: string;
}) {
  const [hidden, setHidden] = useState(false);
  const router = useRouter();
  const displayAccounts = accounts.map((account) => ({
    ...account,
    formattedBalance: hidden
      ? maskFormattedAmount(account.formattedBalance)
      : account.formattedBalance,
  }));

  return (
    <section aria-labelledby="balance-heading" className="mt-7 py-2">
      <p
        className="text-xs font-semibold uppercase tracking-[0.14em] text-muted-foreground"
        id="balance-heading"
      >
        Total balance
      </p>

      {balances.length ? (
        <div className="mt-3 space-y-2.5">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
            <div className="flex flex-wrap items-baseline gap-x-8 gap-y-2">
              {balances.map(({ currency, formatted }) => (
                <p
                  className="text-3xl font-semibold tracking-tight tabular-nums text-foreground sm:text-4xl"
                  key={currency}
                >
                  {hidden ? maskFormattedAmount(formatted) : formatted}
                </p>
              ))}
            </div>
            <Button
              aria-label={
                hidden ? "Show account balances" : "Hide account balances"
              }
              aria-pressed={hidden}
              className="size-9 shrink-0 rounded-lg text-muted-foreground hover:text-foreground"
              onClick={() => setHidden((prev) => !prev)}
              size="icon"
              title={hidden ? "Show account balances" : "Hide account balances"}
              type="button"
              variant="ghost"
            >
              {hidden ? (
                <Eye aria-hidden="true" className="size-4.5" />
              ) : (
                <EyeOff aria-hidden="true" className="size-4.5" />
              )}
            </Button>
          </div>

          {netCashFlow.length ? (
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm">
              {netCashFlow.map((item) => (
                <p className="text-muted-foreground" key={item.currency}>
                  <span
                    className={`font-medium tabular-nums ${
                      item.isPositive
                        ? "text-income"
                        : item.isNegative
                          ? "text-expense"
                          : "text-foreground"
                    }`}
                  >
                    {hidden
                      ? maskFormattedAmount(item.formatted)
                      : `${item.isPositive ? "+" : ""}${item.formatted}`}
                  </span>{" "}
                  net cash flow this month
                </p>
              ))}
            </div>
          ) : null}

          {accounts.length ? (
            <div className="pt-3">
              <div className="mb-2.5 flex items-center justify-between gap-2">
                <p className="text-xs font-medium text-muted-foreground">
                  {accounts.length} active{" "}
                  {accounts.length === 1 ? "account" : "accounts"}
                </p>
                <Link
                  aria-label="Manage accounts"
                  className="rounded-sm text-xs font-medium text-primary hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                  href="/accounts"
                >
                  Manage
                </Link>
              </div>
              <ul className="-mx-4 flex snap-x snap-mandatory scroll-px-4 gap-3 overflow-x-auto px-4 pb-1 sm:mx-0 sm:scroll-px-0 sm:px-0">
                {displayAccounts.map((account) => (
                  <li className="min-w-49 shrink-0 snap-start" key={account.id}>
                    <Link
                      className="flex h-full w-full items-center gap-3 rounded-xl border border-border bg-surface px-3.5 py-3 transition-colors hover:bg-surface-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                      href={`/accounts/${account.id}`}
                      onClick={(event) => {
                        if (
                          window.matchMedia("(min-width: 64rem)").matches ||
                          event.button !== 0 ||
                          event.metaKey ||
                          event.ctrlKey ||
                          event.shiftKey ||
                          event.altKey
                        ) {
                          return;
                        }
                        event.preventDefault();
                        router.push("/accounts");
                      }}
                    >
                      <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-surface-elevated text-primary">
                        <AccountTypeIcon type={account.type} />
                      </span>
                      <span className="min-w-0 text-left">
                        <span className="block truncate text-xs font-medium text-foreground">
                          {account.name}
                        </span>
                        <span className="mt-0.5 block text-sm font-semibold tabular-nums text-foreground">
                          {account.formattedBalance}
                        </span>
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
        </div>
      ) : (
        <FinanceEmptyState
          className="mt-4 max-w-xl"
          description={
            managementAccounts.length
              ? "All accounts are archived. Restore one or add a new account to track daily cash flow."
              : "Add your first account to see your total balance and start tracking daily cash flow."
          }
          icon={WalletCards}
          title={managementAccounts.length ? "No active accounts" : "No accounts yet"}
        >
          {managementAccounts.length ? (
            <Link
              className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-primary px-4 text-sm font-medium text-primary-foreground hover:bg-primary-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
              href="/accounts"
            >
              <WalletCards aria-hidden="true" className="size-4" />
              Manage accounts
            </Link>
          ) : (
            <AccountModal
              defaultCurrency={defaultCurrency}
              triggerClassName="min-h-11 gap-2 rounded-xl px-4"
              triggerContent={
                <>
                  <WalletCards aria-hidden="true" className="size-4" />
                  Create an account
                </>
              }
            />
          )}
        </FinanceEmptyState>
      )}

      {balances.length > 1 ? (
        <p className="mt-3 text-xs text-muted-foreground">
          Multiple currencies are kept separate without exchange conversion.
        </p>
      ) : null}
    </section>
  );
}
