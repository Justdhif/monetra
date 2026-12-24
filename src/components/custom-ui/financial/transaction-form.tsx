"use client";

import {
  type ReactNode,
  useActionState,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
} from "react";
import { useRouter } from "next/navigation";
import {
  createTransactionAction,
  type FinanceActionState,
  updateTransactionAction,
} from "@/app/(app)/actions";
import { AttachmentDropzone } from "@/components/custom-ui/financial/attachment-dropzone";
import { CustomSelect } from "@/components/custom-ui/financial/custom-select";
import { DatePicker } from "@/components/custom-ui/financial/date-picker";
import { useFinanceActionToast } from "@/components/custom-ui/feedback/use-finance-action-toast";
import { MoneyInput } from "@/components/custom-ui/financial/money-input";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

type AccountOption = {
  id: string;
  name: string;
  currency: string;
  type: string;
  balance: string;
  initialBalance: string;
  isArchived: boolean;
};

type CategoryOption = {
  id: string;
  name: string;
  type: string;
};

type BudgetOption = {
  id: string;
  name: string;
  budgetType: "category" | "transaction";
  currency: string;
  periodStart: string;
  periodEnd: string;
};

const initialState: FinanceActionState = { message: "", success: false };

export function TransactionForm({
  accounts,
  categories,
  budgets,
  transaction,
  rightSlot,
  deleteSlot,
  fixedFooter = false,
  onSuccess,
}: {
  accounts: AccountOption[];
  categories: CategoryOption[];
  budgets: BudgetOption[];
  transaction?: {
    id: string;
    type: string;
    amount: string;
    accountId: string;
    destinationAccountId: string | null;
    categoryId: string | null;
    budgetId?: string | null;
    adjustmentDirection: string | null;
    description: string | null;
    occurredAt: Date;
  };
  rightSlot?: ReactNode;
  deleteSlot?: ReactNode;
  fixedFooter?: boolean;
  onSuccess?: () => void;
}) {
  const action = transaction
    ? updateTransactionAction
    : createTransactionAction;
  const [state, formAction, pending] = useActionState(action, initialState);
  const [type, setType] = useState(transaction?.type ?? "expense");
  const [accountId, setAccountId] = useState(transaction?.accountId ?? "");
  const [occurredAt, setOccurredAt] = useState(
    transaction?.occurredAt.toISOString().slice(0, 10) ??
      new Date().toISOString().slice(0, 10),
  );
  const [budgetId, setBudgetId] = useState(transaction?.budgetId ?? "");
  const [dropzoneResetKey, setDropzoneResetKey] = useState(0);
  const formRef = useRef<HTMLFormElement>(null);
  const formId = useId();
  const router = useRouter();
  useFinanceActionToast(state);
  const availableCategories = useMemo(
    () => categories.filter((category) => category.type === type),
    [categories, type],
  );
  const selectedAccount = accounts.find((account) => account.id === accountId);
  const availableBudgets = budgets.filter(
    (budget) =>
      budget.budgetType === "transaction" &&
      budget.currency === selectedAccount?.currency &&
      budget.periodStart <= occurredAt &&
      budget.periodEnd >= occurredAt,
  );

  useEffect(() => {
    if (!state.success) return;
    formRef.current?.reset();
    router.refresh();
    onSuccess?.();
  }, [onSuccess, router, state.success]);

  return (
    <div
      className={
        fixedFooter ? "flex min-h-0 flex-1 flex-col" : "space-y-6"
      }
    >
      <form
        action={formAction}
        className={
          fixedFooter
            ? "grid min-h-0 flex-1 content-start gap-6 overflow-y-auto px-5 py-5 md:grid-cols-12"
            : "grid gap-6 md:grid-cols-12"
        }
        id={formId}
        onReset={() => setDropzoneResetKey((prev) => prev + 1)}
        ref={formRef}
      >
        <div className="space-y-4 md:col-span-6">
          <div className="space-y-2">
            <Label htmlFor="tx-amount-input">Amount</Label>
            <MoneyInput
              className="min-h-12 w-full rounded-xl border border-input bg-background px-3 text-lg font-medium tabular-nums outline-none focus-visible:ring-2 focus-visible:ring-ring"
              defaultValue={transaction?.amount}
              id="tx-amount-input"
              name="amount"
              placeholder="0"
              required
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="tx-type-select">Transaction type</Label>
            <CustomSelect
              id="tx-type-select"
              name="type"
              onValueChange={setType}
              options={[
                { value: "income", label: "Income" },
                { value: "expense", label: "Expense" },
                { value: "transfer", label: "Transfer" },
                { value: "adjustment", label: "Balance adjustment" },
              ]}
              value={type}
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="tx-account-select">
              {type === "transfer" ? "From account" : "Account"}
            </Label>
            <CustomSelect
              defaultValue={transaction?.accountId ?? ""}
              id="tx-account-select"
              name="accountId"
              onValueChange={setAccountId}
              options={accounts.map((account) => ({
                value: account.id,
                label: `${account.name} · ${account.currency}`,
              }))}
              placeholder="Select an account"
            />
          </div>

          {type === "transfer" ? (
            <div className="space-y-2">
              <Label htmlFor="tx-dest-account-select">To account</Label>
              <CustomSelect
                defaultValue={transaction?.destinationAccountId ?? ""}
                id="tx-dest-account-select"
                name="destinationAccountId"
                options={accounts.map((account) => ({
                  value: account.id,
                  label: `${account.name} · ${account.currency}`,
                }))}
                placeholder="Select destination"
              />
            </div>
          ) : null}

          {type === "expense" ? (
            <div className="space-y-2">
              <Label htmlFor="tx-budget-select">Transaction budget</Label>
              {transaction?.budgetId &&
              !budgets.some((budget) => budget.id === transaction.budgetId) ? (
                <Input
                  name="budgetId"
                  type="hidden"
                  value={transaction.budgetId}
                />
              ) : (
                <CustomSelect
                  id="tx-budget-select"
                  name="budgetId"
                  onValueChange={setBudgetId}
                  options={availableBudgets.map((budget) => ({
                    value: budget.id,
                    label: `${budget.name} · ${budget.currency}`,
                  }))}
                  placeholder="No transaction budget"
                  value={
                    availableBudgets.some((budget) => budget.id === budgetId)
                      ? budgetId
                      : ""
                  }
                />
              )}
            </div>
          ) : null}

          {type === "income" || type === "expense" ? (
            <div className="space-y-2">
              <Label htmlFor="tx-category-select">Category</Label>
              <CustomSelect
                defaultValue={transaction?.categoryId ?? ""}
                id="tx-category-select"
                name="categoryId"
                options={availableCategories.map((category) => ({
                  value: category.id,
                  label: category.name,
                }))}
                placeholder="Select a category"
              />
            </div>
          ) : null}

          {type === "adjustment" ? (
            <div className="space-y-2">
              <Label htmlFor="tx-adjustment-select">Adjustment</Label>
              <CustomSelect
                defaultValue={transaction?.adjustmentDirection ?? ""}
                id="tx-adjustment-select"
                name="adjustmentDirection"
                options={[
                  { value: "increase", label: "Increase balance" },
                  { value: "decrease", label: "Decrease balance" },
                ]}
                placeholder="Choose direction"
              />
            </div>
          ) : null}

          <div className="space-y-2">
            <Label htmlFor="tx-date-picker">Date</Label>
            <DatePicker
              onChange={(value) => {
                setOccurredAt(value);
                setBudgetId("");
              }}
              id="tx-date-picker"
              name="occurredAt"
              value={occurredAt}
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="tx-description-input">
              Description{" "}
              <span className="font-normal text-muted-foreground">
                (optional)
              </span>
            </Label>
            <Textarea
              autoComplete="off"
              className="min-h-24 resize-none rounded-xl border-input bg-background px-3 py-2.5 text-sm font-normal"
              defaultValue={transaction?.description ?? ""}
              id="tx-description-input"
              maxLength={200}
              name="description"
              placeholder="What was this for?"
              rows={3}
            />
          </div>
        </div>

        <div className="space-y-4 md:col-span-6 md:border-l md:border-border md:pl-6">
          {transaction ? (
            rightSlot
          ) : (
            <AttachmentDropzone key={dropzoneResetKey} />
          )}
        </div>

        {transaction ? (
          <Input name="transactionId" type="hidden" value={transaction.id} />
        ) : null}
      </form>

      <div
        className={
          fixedFooter
            ? "shrink-0 space-y-3 border-t border-border bg-surface px-5 py-4"
            : "space-y-3 border-t border-border pt-4"
        }
      >
        {state.message && !state.success ? (
          <p
            className="text-sm text-destructive"
            role="alert"
          >
            {state.message}
          </p>
        ) : null}

        {accounts.length === 0 ? (
          <p className="text-xs text-muted-foreground">
            Add an account before recording a transaction.
          </p>
        ) : null}

        <div
          className={
            deleteSlot ? "grid grid-cols-2 gap-3" : "flex"
          }
        >
          {deleteSlot}
          <Button
            className={
              fixedFooter && deleteSlot
                ? "h-auto min-h-11 w-full whitespace-normal px-2 text-xs"
                : "min-h-11 w-full"
            }
            disabled={pending || accounts.length === 0}
            form={formId}
            type="submit"
          >
            {pending
              ? transaction
                ? "Updating transaction..."
                : "Saving transaction..."
              : transaction
                ? "Update transaction"
                : "Save transaction"}
          </Button>
        </div>
      </div>
    </div>
  );
}
