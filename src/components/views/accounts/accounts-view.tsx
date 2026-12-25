"use client";

import {
  Archive,
  ArchiveRestore,
  ArrowLeft,
  Filter,
  Pencil,
  Plus,
  Search,
  WalletCards,
} from "lucide-react";
import Link from "next/link";
import { unstable_rethrow, useRouter } from "next/navigation";
import { useCallback, useMemo, useRef, useState } from "react";
import { flushSync } from "react-dom";
import {
  archiveAccountAction,
  getAccountDetailAction,
  restoreAccountAction,
} from "@/app/(app)/actions";
import { AccountDetailContent } from "@/components/custom-ui/financial/account-detail-content";
import { AccountModal } from "@/components/custom-ui/financial/account-modal";
import { AccountTypeIcon } from "@/components/custom-ui/financial/account-type-icon";
import { MobileFilterSheet } from "@/components/custom-ui/financial/mobile-filter-sheet";
import { MobilePageHeaderPortal } from "@/components/custom-ui/app-shell/mobile-page-header-portal";
import { FinanceActionForm } from "@/components/custom-ui/feedback/finance-action-form";
import { FinanceEmptyState } from "@/components/custom-ui/feedback/finance-empty-state";
import { LoadingSpinner } from "@/components/custom-ui/feedback/loading-spinner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Popover,
  PopoverContent,
  PopoverTitle,
  PopoverTrigger,
} from "@/components/ui/popover";
import {
  RadioGroup,
  RadioGroupItem,
} from "@/components/ui/radio-group";
import { cn } from "@/lib/utils";
import { formatMoney } from "@/lib/format-money";
import type {
  AccountDetailData,
  getAccounts,
} from "@/infrastructure/database/repositories/finance-repository";

type AccountList = Awaited<ReturnType<typeof getAccounts>>;
type AccountStatusFilter = "all" | "active" | "archived";
type AccountTypeFilter =
  | "all"
  | "bank"
  | "cash"
  | "ewallet"
  | "savings"
  | "other";

const accountTypeLabels: Record<string, string> = {
  bank: "Bank",
  cash: "Cash",
  ewallet: "E-wallet",
  savings: "Savings",
  other: "Other",
};

const statusOptions = [
  { value: "all", label: "All accounts" },
  { value: "active", label: "Active" },
  { value: "archived", label: "Archived" },
];

const typeOptions = [
  { value: "all", label: "All types" },
  { value: "bank", label: "Bank" },
  { value: "cash", label: "Cash" },
  { value: "ewallet", label: "E-wallet" },
  { value: "savings", label: "Savings" },
  { value: "other", label: "Other" },
];

function accountNameTransitionStyle(accountId: string) {
  return { viewTransitionName: `account-name-${accountId}` };
}

function transitionMobileDetail(update: () => void) {
  const startViewTransition = document.startViewTransition;

  if (
    window.matchMedia("(min-width: 64rem)").matches ||
    window.matchMedia("(prefers-reduced-motion: reduce)").matches ||
    typeof startViewTransition !== "function"
  ) {
    update();
    return;
  }

  startViewTransition.call(document, () => flushSync(update));
}

function AccountFilterOptions({
  groupId,
  label,
  onChange,
  options,
  value,
}: {
  groupId: string;
  label: string;
  onChange: (value: string | null) => void;
  options: { value: string; label: string }[];
  value: string;
}) {
  return (
    <fieldset>
      <legend className="mb-2 text-xs font-semibold text-muted-foreground">
        {label}
      </legend>
      <RadioGroup
        aria-label={label}
        className="gap-1"
        onValueChange={onChange}
        value={value}
      >
        {options.map((option) => {
          const optionId = `${groupId}-${option.value}`;

          return (
            <Label
              className="flex min-h-9 cursor-pointer items-center gap-3 rounded-lg px-2 hover:bg-muted"
              htmlFor={optionId}
              key={option.value}
            >
              <RadioGroupItem id={optionId} value={option.value} />
              <span>{option.label}</span>
            </Label>
          );
        })}
      </RadioGroup>
    </fieldset>
  );
}

function AccountDetailPanel({
  account,
  defaultCurrency,
  onBack,
  onDataChange,
}: {
  account: AccountDetailData;
  defaultCurrency: string;
  onBack?: () => void;
  onDataChange?: () => void;
}) {
  const router = useRouter();
  const refreshPage = () => {
    router.refresh();
    onDataChange?.();
  };

  return (
    <section
      aria-label={`${account.account.name} account details`}
      aria-modal={onBack ? true : undefined}
      className="fixed inset-0 z-50 flex min-h-0 flex-col bg-background pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)] lg:static lg:col-start-2 lg:row-start-1 lg:z-auto lg:h-[calc(100dvh-12rem)] lg:overflow-hidden lg:rounded-2xl lg:border lg:border-border lg:bg-surface lg:pt-0 lg:pb-0"
      onKeyDown={(event) => {
        if (!onBack || event.defaultPrevented) return;
        if (
          event.target instanceof Element &&
          event.target.closest('[role="dialog"]') !== event.currentTarget
        ) {
          return;
        }
        if (event.key === "Escape") {
          onBack();
          return;
        }
        if (event.key !== "Tab") return;

        const panel = event.currentTarget;
        const focusable = Array.from(
          panel.querySelectorAll<HTMLElement>(
            'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
          ),
        ).filter((element) => element.offsetParent !== null);
        if (focusable.length === 0) {
          event.preventDefault();
          return;
        }

        const first = focusable[0];
        const last = focusable[focusable.length - 1];
        if (event.shiftKey && document.activeElement === first) {
          event.preventDefault();
          last.focus();
        } else if (!event.shiftKey && document.activeElement === last) {
          event.preventDefault();
          first.focus();
        }
      }}
      role={onBack ? "dialog" : undefined}
    >
      <header className="flex shrink-0 items-center gap-3 border-b border-border px-4 py-3 sm:px-5">
        {onBack ? (
          <Button
            aria-label="Back to accounts"
            className="size-10 shrink-0 rounded-xl text-muted-foreground hover:text-foreground lg:hidden"
            onClick={onBack}
            size="icon"
            type="button"
            variant="ghost"
            autoFocus
          >
            <ArrowLeft aria-hidden="true" className="size-5" />
          </Button>
        ) : (
          <Link
            aria-label="Back to accounts"
            className="inline-flex size-10 shrink-0 items-center justify-center rounded-xl text-muted-foreground hover:bg-surface-hover hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring lg:hidden"
            href="/accounts"
          >
            <ArrowLeft aria-hidden="true" className="size-5" />
          </Link>
        )}
        <div className="min-w-0 flex-1">
          <h1
            className="truncate text-base font-semibold lg:hidden"
            style={accountNameTransitionStyle(account.account.id)}
          >
            {account.account.name}
          </h1>
          <h2
            className="hidden truncate text-base font-semibold lg:block"
            style={accountNameTransitionStyle(account.account.id)}
          >
            {account.account.name}
          </h2>
          <p className="truncate text-xs text-muted-foreground">
            {accountTypeLabels[account.account.type] ?? "Other"} ·{" "}
            {account.account.currency}
            {account.account.isArchived ? " · Archived" : ""}
          </p>
        </div>
        <AccountModal
          account={account.account}
          defaultCurrency={defaultCurrency}
          onSuccess={refreshPage}
          triggerClassName="size-10 min-h-10 rounded-xl p-0"
          triggerContent={
            <>
              <Pencil aria-hidden="true" className="size-4" />
              <span className="sr-only">Edit account</span>
            </>
          }
        />
      </header>

      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
        <AccountDetailContent data={account} onDataChange={refreshPage} />
      </div>
      <div className="shrink-0 border-t border-border px-4 py-4 sm:px-5">
        <FinanceActionForm
          action={
            account.account.isArchived
              ? restoreAccountAction
              : archiveAccountAction
          }
          className="min-w-0"
          onSuccess={refreshPage}
        >
          <Input
            name="accountId"
            type="hidden"
            value={account.account.id}
          />
          <Button
            className="min-h-11 w-full gap-2"
            type="submit"
            variant="outline"
          >
            {account.account.isArchived ? (
              <ArchiveRestore aria-hidden="true" className="size-4" />
            ) : (
              <Archive aria-hidden="true" className="size-4" />
            )}
            {account.account.isArchived ? "Restore account" : "Archive account"}
          </Button>
        </FinanceActionForm>
      </div>
    </section>
  );
}

function AccountDetailLoadingOrError({
  accountId,
  accountName,
  error,
  loading,
  onBack,
  onRetry,
}: {
  accountId?: string;
  accountName: string;
  error: string | null;
  loading: boolean;
  onBack: () => void;
  onRetry: () => void;
}) {
  return (
    <section
      aria-label={`${accountName} account details`}
      aria-modal="true"
      className="fixed inset-0 z-50 flex min-h-0 flex-col bg-background pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)] lg:static lg:col-start-2 lg:row-start-1 lg:z-auto lg:h-[calc(100dvh-12rem)] lg:overflow-hidden lg:rounded-2xl lg:border lg:border-border lg:bg-surface lg:pt-0 lg:pb-0"
      onKeyDown={(event) => {
        if (event.key === "Escape") onBack();
      }}
      role="dialog"
    >
      <header className="flex shrink-0 items-center gap-3 border-b border-border px-4 py-3 sm:px-5">
        <Button
          aria-label="Back to accounts"
          className="size-10 shrink-0 rounded-xl text-muted-foreground hover:text-foreground"
          onClick={onBack}
          size="icon"
          type="button"
          variant="ghost"
          autoFocus
        >
          <ArrowLeft aria-hidden="true" className="size-5" />
        </Button>
        <div className="min-w-0 flex-1">
          <h1
            className="truncate text-base font-semibold lg:hidden"
            style={
              accountId ? accountNameTransitionStyle(accountId) : undefined
            }
          >
            {accountName}
          </h1>
          <h2
            className="hidden truncate text-base font-semibold lg:block"
            style={
              accountId ? accountNameTransitionStyle(accountId) : undefined
            }
          >
            {accountName}
          </h2>
          <p className="text-xs text-muted-foreground">Account details</p>
        </div>
      </header>
      <div
        aria-busy={loading}
        className="flex min-h-0 flex-1 flex-col items-center justify-center gap-3 px-5 text-center"
      >
        {loading ? (
          <LoadingSpinner label="Loading account details" />
        ) : (
          <>
            <p className="text-sm text-destructive" role="alert">
              {error}
            </p>
            <Button onClick={onRetry} type="button" variant="outline">
              Try again
            </Button>
          </>
        )}
      </div>
    </section>
  );
}

export function AccountsView({
  accounts,
  defaultCurrency,
  selectedAccount,
}: {
  accounts: AccountList;
  defaultCurrency: string;
  selectedAccount?: AccountDetailData;
}) {
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState<AccountStatusFilter>("all");
  const [type, setType] = useState<AccountTypeFilter>("all");
  const [mobileSelectedAccount, setMobileSelectedAccount] =
    useState<AccountDetailData | null>(null);
  const [mobileSelectedAccountId, setMobileSelectedAccountId] = useState<
    string | null
  >(null);
  const [mobileDetailLoading, setMobileDetailLoading] = useState(false);
  const [mobileDetailError, setMobileDetailError] = useState<string | null>(
    null,
  );
  const detailRequestRef = useRef(0);
  const mobileFocusReturnRef = useRef<HTMLAnchorElement | null>(null);
  const selectedAccountForView = selectedAccount ?? mobileSelectedAccount;
  const hasSelectedAccount = Boolean(
    selectedAccount || mobileSelectedAccountId,
  );
  const selectedAccountId = selectedAccountForView?.account.id;
  const searchTerm = query.trim().toLocaleLowerCase();
  const loadMobileAccount = useCallback(
    async (accountId: string, clearAccount = true) => {
      const requestId = ++detailRequestRef.current;
      const updateSelection = () => {
        setMobileSelectedAccountId(accountId);
        setMobileDetailLoading(true);
        setMobileDetailError(null);
        if (clearAccount) setMobileSelectedAccount(null);
      };
      if (clearAccount) {
        transitionMobileDetail(updateSelection);
      } else {
        updateSelection();
      }

      try {
        const result = await getAccountDetailAction(accountId);
        if (requestId !== detailRequestRef.current) return;
        if (result.success) {
          setMobileSelectedAccount(result.data);
        } else {
          setMobileDetailError(result.message);
          setMobileSelectedAccount(null);
        }
      } catch (error) {
        unstable_rethrow(error);
        if (requestId !== detailRequestRef.current) return;
        setMobileDetailError(
          "Unable to load account details. Please try again.",
        );
        setMobileSelectedAccount(null);
      } finally {
        if (requestId === detailRequestRef.current) {
          setMobileDetailLoading(false);
        }
      }
    },
    [],
  );
  const closeMobileAccount = useCallback(() => {
    detailRequestRef.current += 1;
    const focusTarget = mobileFocusReturnRef.current;
    transitionMobileDetail(() => {
      setMobileSelectedAccountId(null);
      setMobileSelectedAccount(null);
      setMobileDetailLoading(false);
      setMobileDetailError(null);
    });
    window.requestAnimationFrame(() => focusTarget?.focus());
  }, []);
  const filteredAccounts = useMemo(
    () =>
      accounts.filter((account) => {
        const matchesStatus =
          status === "all" ||
          (status === "archived" ? account.isArchived : !account.isArchived);
        const matchesType = type === "all" || account.type === type;
        const matchesQuery = [
          account.name,
          account.type,
          account.currency,
          account.isArchived ? "archived" : "active",
        ]
          .join(" ")
          .toLocaleLowerCase()
          .includes(searchTerm);

        return matchesStatus && matchesType && matchesQuery;
      }),
    [accounts, searchTerm, status, type],
  );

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
      <header
        className={cn(
          "flex flex-wrap items-end justify-between gap-4",
          hasSelectedAccount && "hidden lg:flex",
        )}
      >
        <div>
          <p className="text-sm text-muted-foreground">
            Search and manage your accounts and balances.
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

      <div className="mt-6 grid items-stretch gap-5 lg:grid-cols-[minmax(17rem,0.38fr)_minmax(0,0.62fr)]">
        <section
          aria-label="Account list"
          className={cn("min-w-0", hasSelectedAccount && "hidden lg:block")}
        >
          <div className="mb-4 flex items-center gap-2">
            <div className="relative min-w-0 flex-1">
              <Label className="sr-only" htmlFor="accounts-search">
                Search accounts
              </Label>
              <Search
                aria-hidden="true"
                className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
              />
              <Input
                className="min-h-11 pl-9"
                id="accounts-search"
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Search accounts"
                type="search"
                value={query}
              />
            </div>
            <div className="lg:hidden">
              <MobileFilterSheet
                footer={
                  <Button
                    className="min-h-11 w-full"
                    onClick={() => {
                      setStatus("all");
                      setType("all");
                    }}
                    type="button"
                    variant="ghost"
                  >
                    Clear filters
                  </Button>
                }
                title="Filter accounts"
                triggerLabel="Open account filters"
                triggerVariant={
                  status !== "all" || type !== "all"
                    ? "secondary"
                    : "outline"
                }
              >
                <div className="space-y-5">
                  <AccountFilterOptions
                    groupId="mobile-account-status"
                    label="Status"
                    onChange={(value) =>
                      setStatus(
                        value === "active" || value === "archived"
                          ? value
                          : "all",
                      )
                    }
                    options={statusOptions}
                    value={status}
                  />
                  <AccountFilterOptions
                    groupId="mobile-account-type"
                    label="Account type"
                    onChange={(value) => {
                      setType(
                        value === "bank" ||
                          value === "cash" ||
                          value === "ewallet" ||
                          value === "savings" ||
                          value === "other"
                          ? value
                          : "all",
                      );
                    }}
                    options={typeOptions}
                    value={type}
                  />
                </div>
              </MobileFilterSheet>
            </div>
            <div className="hidden lg:block">
              <Popover>
                <PopoverTrigger
                  render={
                    <Button
                      aria-label="Open account filters"
                      className="size-11"
                      size="icon-lg"
                      title="Filter accounts"
                      type="button"
                      variant={
                        status !== "all" || type !== "all"
                          ? "secondary"
                          : "outline"
                      }
                    />
                  }
                >
                  <Filter aria-hidden="true" />
                </PopoverTrigger>
                <PopoverContent align="end" className="w-72">
                  <PopoverTitle>Filter accounts</PopoverTitle>
                  <AccountFilterOptions
                    groupId="account-status"
                    label="Status"
                    onChange={(value) =>
                      setStatus(
                        value === "active" || value === "archived"
                          ? value
                          : "all",
                      )
                    }
                    options={statusOptions}
                    value={status}
                  />
                  <AccountFilterOptions
                    groupId="account-type"
                    label="Account type"
                    onChange={(value) => {
                      setType(
                        value === "bank" ||
                          value === "cash" ||
                          value === "ewallet" ||
                          value === "savings" ||
                          value === "other"
                          ? value
                          : "all",
                      );
                    }}
                    options={typeOptions}
                    value={type}
                  />
                  <Button
                    className="w-full"
                    onClick={() => {
                      setStatus("all");
                      setType("all");
                    }}
                    type="button"
                    variant="ghost"
                  >
                    Clear filters
                  </Button>
                </PopoverContent>
              </Popover>
            </div>
          </div>

          {filteredAccounts.length ? (
            <div className="space-y-5">
              {[
                {
                  label: "Active accounts",
                  items: filteredAccounts.filter(
                    (account) => !account.isArchived,
                  ),
                },
                {
                  label: "Archived accounts",
                  items: filteredAccounts.filter(
                    (account) => account.isArchived,
                  ),
                },
              ].map(({ label, items }) =>
                items.length ? (
                  <section aria-label={label} key={label}>
                    <h2 className="mb-2 text-xs font-semibold text-muted-foreground">
                      {label} · {items.length}
                    </h2>
                    <ul className="space-y-2">
                      {items.map((account) => {
                        const isSelected = account.id === selectedAccountId;

                        return (
                          <li key={account.id}>
                            <Link
                              aria-current={isSelected ? "page" : undefined}
                              className={cn(
                                "flex min-h-20 items-center gap-3 rounded-2xl border px-3.5 py-3 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
                                isSelected
                                  ? "border-primary bg-primary-muted"
                                  : "border-border bg-surface hover:bg-surface-hover",
                              )}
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
                                mobileFocusReturnRef.current =
                                  event.currentTarget;
                                void loadMobileAccount(account.id);
                              }}
                            >
                              <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-surface-elevated text-primary">
                                <AccountTypeIcon type={account.type} />
                              </span>
                              <span className="min-w-0 flex-1">
                                <span
                                  className="block truncate text-sm font-semibold text-foreground"
                                  style={accountNameTransitionStyle(account.id)}
                                >
                                  {account.name}
                                </span>
                                <span className="mt-1 block truncate text-xs text-muted-foreground">
                                  {accountTypeLabels[account.type] ?? "Other"} ·{" "}
                                  {account.currency}
                                  {account.isArchived ? " · Archived" : ""}
                                </span>
                              </span>
                              <span className="shrink-0 text-right text-sm font-semibold tabular-nums text-foreground">
                                {formatMoney(account.balance, account.currency)}
                              </span>
                            </Link>
                          </li>
                        );
                      })}
                    </ul>
                  </section>
                ) : null,
              )}
            </div>
          ) : (
            <FinanceEmptyState
              className="min-h-52"
              description={
                accounts.length
                  ? "Try another search or adjust the account filters."
                  : "Add an account to see its balance and track your financial activity."
              }
              icon={WalletCards}
              title={accounts.length ? "No matching accounts" : "No accounts yet"}
              headingLevel={2}
            />
          )}
        </section>

        {hasSelectedAccount ? (
          selectedAccountForView ? (
            <AccountDetailPanel
              account={selectedAccountForView}
              defaultCurrency={defaultCurrency}
              onBack={
                mobileSelectedAccountId ? closeMobileAccount : undefined
              }
              onDataChange={
                mobileSelectedAccountId
                  ? () =>
                      void loadMobileAccount(
                        mobileSelectedAccountId,
                        false,
                      )
                  : undefined
              }
            />
          ) : (
            <AccountDetailLoadingOrError
              accountId={mobileSelectedAccountId ?? undefined}
              accountName={
                accounts.find(
                  (account) => account.id === mobileSelectedAccountId,
                )?.name ?? "Account details"
              }
              error={mobileDetailError}
              loading={mobileDetailLoading}
              onBack={closeMobileAccount}
              onRetry={() => {
                if (mobileSelectedAccountId) {
                  void loadMobileAccount(mobileSelectedAccountId);
                }
              }}
            />
          )
        ) : (
          <section className="hidden min-h-96 flex-col items-center justify-center rounded-2xl border border-dashed border-border px-6 text-center lg:h-[calc(100dvh-12rem)] lg:min-h-0 lg:flex">
            <span className="grid size-12 place-items-center rounded-2xl bg-surface-elevated text-primary">
              <WalletCards aria-hidden="true" className="size-6" />
            </span>
            <h2 className="mt-4 text-base font-semibold">
              Select an account
            </h2>
            <p className="mt-1 max-w-sm text-sm text-muted-foreground">
              Choose an account from the list to view its balance and activity.
            </p>
          </section>
        )}
      </div>
    </main>
  );
}
