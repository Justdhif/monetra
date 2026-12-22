"use client";

import {
  ArrowLeft,
  LoaderCircle,
  Search,
  WalletCards,
} from "lucide-react";
import {
  type ReactNode,
  useCallback,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  getAccountDetailAction,
  type AccountDetailData,
} from "@/app/(app)/actions";
import { unstable_rethrow } from "next/navigation";
import { AccountDetailSheetContent } from "@/components/custom-ui/financial/account-detail-sheet-content";
import { AccountModal } from "@/components/custom-ui/financial/account-modal";
import { AccountTypeIcon } from "@/components/custom-ui/financial/account-type-icon";
import { FinanceEmptyState } from "@/components/custom-ui/feedback/finance-empty-state";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";

const ACCOUNT_TYPE_LABELS: Record<string, string> = {
  bank: "Bank",
  cash: "Cash",
  ewallet: "E-wallet",
  savings: "Savings",
  other: "Other",
};

export function AccountManagementSheet({
  accounts,
  defaultCurrency,
  triggerContent,
  triggerClassName,
  triggerLabel = "Manage",
  triggerVariant = "ghost",
  initialAccountId,
}: {
  accounts: {
    id: string;
    name: string;
    type: string;
    currency: string;
    isArchived: boolean;
    formattedBalance: string;
  }[];
  defaultCurrency: string;
  triggerContent?: ReactNode;
  triggerClassName?: string;
  triggerLabel?: string;
  triggerVariant?: "default" | "ghost";
  initialAccountId?: string;
}) {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");
  const [selectedAccountId, setSelectedAccountId] = useState<string | null>(
    null,
  );
  const [showBackButton, setShowBackButton] = useState(false);
  const [accountDetail, setAccountDetail] = useState<AccountDetailData | null>(
    null,
  );
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailError, setDetailError] = useState<string | null>(null);
  const [nestedModalOpen, setNestedModalOpen] = useState(false);
  const detailRequestRef = useRef(0);
  const searchTerm = search.trim().toLocaleLowerCase();
  const filteredAccounts = useMemo(
    () =>
      accounts.filter((account) =>
        [
          account.name,
          account.type,
          account.currency,
          account.isArchived ? "archived" : "active",
        ]
          .join(" ")
          .toLocaleLowerCase()
          .includes(searchTerm),
      ),
    [accounts, searchTerm],
  );
  const loadAccountDetail = useCallback(async (accountId: string) => {
    const requestId = ++detailRequestRef.current;
    setDetailLoading(true);
    setDetailError(null);
    try {
      const result = await getAccountDetailAction(accountId);
      if (requestId !== detailRequestRef.current) return;
      if (result.success) {
        setAccountDetail(result.data);
      } else {
        setAccountDetail(null);
        setDetailError(result.message);
      }
    } catch (error) {
      unstable_rethrow(error);
      if (requestId !== detailRequestRef.current) return;
      setAccountDetail(null);
      setDetailError("Unable to load account details. Please try again.");
    } finally {
      if (requestId === detailRequestRef.current) setDetailLoading(false);
    }
  }, []);

  const resetAccountDetail = useCallback(() => {
    detailRequestRef.current += 1;
    setSelectedAccountId(null);
    setShowBackButton(false);
    setAccountDetail(null);
    setDetailLoading(false);
    setDetailError(null);
    setNestedModalOpen(false);
  }, []);

  const selectAccount = useCallback(
    (accountId: string, fromAccountList = false) => {
      setAccountDetail(null);
      setDetailError(null);
      setDetailLoading(true);
      setSelectedAccountId(accountId);
      setShowBackButton(fromAccountList);
      void loadAccountDetail(accountId);
    },
    [loadAccountDetail],
  );

  const handleOpenChange = useCallback(
    (nextOpen: boolean) => {
      setOpen(nextOpen);
      if (!nextOpen) {
        setSearch("");
        resetAccountDetail();
      } else if (initialAccountId) {
        selectAccount(initialAccountId);
      }
    },
    [initialAccountId, resetAccountDetail, selectAccount],
  );

  const handleBackToAccounts = useCallback(() => {
    resetAccountDetail();
  }, [resetAccountDetail]);

  const refreshSelectedAccount = useCallback(() => {
    if (selectedAccountId) void loadAccountDetail(selectedAccountId);
  }, [loadAccountDetail, selectedAccountId]);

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
          triggerLabel
        )}
      </SheetTrigger>
      <SheetContent
        className="data-[side=right]:w-full gap-0 rounded-none border-l-0 bg-surface p-0 sm:data-[side=right]:w-3/4"
        side="right"
      >
        <div className="relative flex min-h-0 flex-1 flex-col">
          <SheetHeader
            className={
              selectedAccountId && showBackButton
                ? "flex shrink-0 flex-row items-start gap-3 border-b border-border px-5 pb-4 pt-5 pr-14"
                : "shrink-0 border-b border-border px-5 pb-4 pt-5 pr-14"
            }
          >
            {selectedAccountId ? (
              <>
                {showBackButton ? (
                  <Button
                    aria-label="Back to accounts"
                    className="size-9 shrink-0"
                    onClick={handleBackToAccounts}
                    size="icon"
                    type="button"
                    variant="ghost"
                  >
                    <ArrowLeft aria-hidden="true" className="size-4" />
                  </Button>
                ) : null}
                <div className="min-w-0">
                  <SheetTitle>
                    {accountDetail?.account.name ?? "Account details"}
                  </SheetTitle>
                  <SheetDescription>
                    {accountDetail
                      ? `${accountDetail.account.type} | ${accountDetail.account.currency}${accountDetail.account.isArchived ? " | Archived" : ""}`
                      : "Loading account details."}
                  </SheetDescription>
                </div>
              </>
            ) : (
              <>
                <SheetTitle>Accounts</SheetTitle>
                <SheetDescription>
                  Search your accounts or open one to view its details.
                </SheetDescription>
              </>
            )}
          </SheetHeader>

          {selectedAccountId ? (
            accountDetail ? (
              <div className="relative flex min-h-0 flex-1 flex-col">
                {detailLoading ? (
                  <div
                    aria-busy="true"
                    className="flex shrink-0 items-center gap-2 px-5 py-3 text-sm text-muted-foreground"
                    role="status"
                  >
                    <LoaderCircle aria-hidden="true" className="size-4 animate-spin" />
                    Refreshing account details
                  </div>
                ) : null}
                <AccountDetailSheetContent
                  data={accountDetail}
                  onDataChange={refreshSelectedAccount}
                  onModalOpenChange={setNestedModalOpen}
                />
              </div>
            ) : (
              <div className="min-h-0 flex-1 overflow-y-auto">
                {detailLoading ? (
                  <div
                    aria-busy="true"
                    className="flex items-center gap-2 px-5 py-7 text-sm text-muted-foreground"
                    role="status"
                  >
                    <LoaderCircle aria-hidden="true" className="size-4 animate-spin" />
                    Loading account details
                  </div>
                ) : null}
                {detailError ? (
                  <div className="space-y-3 px-5 py-7">
                    <p className="text-sm text-destructive" role="alert">
                      {detailError}
                    </p>
                    <Button
                      onClick={() => void loadAccountDetail(selectedAccountId)}
                      type="button"
                      variant="outline"
                    >
                      Try again
                    </Button>
                  </div>
                ) : null}
              </div>
            )
          ) : (
            <>
              <div className="min-h-0 flex-1 space-y-4 overflow-y-auto px-5 py-5">
                <div className="relative">
                  <Label className="sr-only" htmlFor="account-sheet-search">
                    Search accounts
                  </Label>
                  <Search
                    aria-hidden="true"
                    className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
                  />
                  <Input
                    className="min-h-11 pl-9"
                    id="account-sheet-search"
                    onChange={(event) => setSearch(event.target.value)}
                    placeholder="Search accounts"
                    type="search"
                    value={search}
                  />
                </div>

                {filteredAccounts.length ? (
                  <ul aria-label="Accounts" className="space-y-2">
                    {filteredAccounts.map((account) => (
                      <li key={account.id}>
                        <Button
                          className="h-auto min-h-0 w-full justify-start gap-3 whitespace-normal rounded-xl border border-border bg-background px-3.5 py-3 text-left hover:bg-surface-hover active:translate-y-0"
                          onClick={() => selectAccount(account.id, true)}
                          type="button"
                          variant="ghost"
                        >
                          <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-surface-elevated text-primary">
                            <AccountTypeIcon type={account.type} />
                          </span>
                          <span className="min-w-0 flex-1">
                            <span className="block truncate text-sm font-medium text-foreground">
                              {account.name}
                            </span>
                            <span className="mt-0.5 block text-xs text-muted-foreground">
                              {ACCOUNT_TYPE_LABELS[account.type] ?? "Other"} |{" "}
                              {account.currency}
                              {account.isArchived ? " | Archived" : ""}
                            </span>
                          </span>
                          <span className="shrink-0 text-sm font-semibold tabular-nums text-foreground">
                            {account.formattedBalance}
                          </span>
                        </Button>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <FinanceEmptyState
                    className="min-h-52"
                    description={
                      searchTerm
                        ? "Try a different search term."
                        : "Add your first account to start tracking balances."
                    }
                    icon={WalletCards}
                    title={
                      searchTerm ? "No matching accounts" : "No accounts yet"
                    }
                    headingLevel={3}
                  />
                )}
              </div>

              <SheetFooter className="shrink-0 border-t border-border bg-surface px-5 py-4">
                <AccountModal
                  defaultCurrency={defaultCurrency}
                  onOpenChange={setNestedModalOpen}
                  triggerClassName="min-h-11 w-full"
                />
              </SheetFooter>
            </>
          )}

          {nestedModalOpen ? (
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 z-[100] bg-black/40"
            />
          ) : null}
        </div>
      </SheetContent>
    </Sheet>
  );
}
