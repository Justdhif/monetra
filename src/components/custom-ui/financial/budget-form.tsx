"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  createBudgetAction,
  type FinanceActionState,
  updateBudgetAction,
} from "@/app/(app)/actions";
import { CustomSelect } from "@/components/custom-ui/financial/custom-select";
import { DatePicker } from "@/components/custom-ui/financial/date-picker";
import { useFinanceActionToast } from "@/components/custom-ui/feedback/use-finance-action-toast";
import { MoneyInput } from "@/components/custom-ui/financial/money-input";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

type CategoryOption = { id: string; name: string };
const initialState: FinanceActionState = { message: "", success: false };

export function BudgetForm({
  categories,
  currency,
  periodStart,
  periodEnd,
  budget,
  fixedFooter = false,
  onSuccess,
}: {
  categories: CategoryOption[];
  currency: string;
  periodStart: string;
  periodEnd: string;
  budget?: {
    id: string;
    name: string;
    budgetType: "category" | "transaction";
    categoryId: string | null;
    amount: string;
    currency: string;
    periodStart: string;
    periodEnd: string;
  };
  fixedFooter?: boolean;
  onSuccess?: () => void;
}) {
  const [state, formAction, pending] = useActionState(
    budget ? updateBudgetAction : createBudgetAction,
    initialState,
  );
  const formRef = useRef<HTMLFormElement>(null);
  const router = useRouter();
  const [budgetType, setBudgetType] = useState(
    budget?.budgetType ?? "category",
  );
  useFinanceActionToast(state);

  useEffect(() => {
    if (!state.success) return;
    formRef.current?.reset();
    router.refresh();
    onSuccess?.();
  }, [onSuccess, router, state.success]);

  const now = new Date();
  const maxBudgetDate = new Date(
    now.getFullYear(),
    now.getMonth() + 4,
    0,
  );

  return (
    <form
      action={formAction}
      className={
        fixedFooter
          ? "flex min-h-0 flex-1 flex-col"
          : "grid gap-4 sm:grid-cols-2"
      }
      ref={formRef}
    >
      <div
        className={
          fixedFooter
            ? "grid min-h-0 flex-1 content-start gap-4 overflow-y-auto px-5 py-5 sm:grid-cols-2"
            : "contents"
        }
      >
        <Label className="flex-col items-stretch text-sm font-medium">
          Budget name
          <Input
            className="min-h-11 w-full rounded-xl border border-input bg-background px-3 font-normal outline-none focus-visible:ring-2 focus-visible:ring-ring"
            maxLength={80}
            name="name"
            defaultValue={budget?.name}
            placeholder="Monthly groceries"
            required
          />
        </Label>
        <div className="space-y-2 text-sm font-medium">
          <Label htmlFor="budget-type-select">Budget type</Label>
          <CustomSelect
            id="budget-type-select"
            name="budgetType"
            onValueChange={(value) =>
              setBudgetType(value === "transaction" ? "transaction" : "category")
            }
            options={[
              { value: "category", label: "Category budget" },
              { value: "transaction", label: "Transaction budget" },
            ]}
            value={budgetType}
          />
        </div>
        {budgetType === "category" ? (
          <div className="space-y-2 text-sm font-medium">
            <Label htmlFor="budget-category-select">Expense category</Label>
            <CustomSelect
              defaultValue={budget?.categoryId ?? ""}
              id="budget-category-select"
              name="categoryId"
              options={categories.map((category) => ({
                value: category.id,
                label: category.name,
              }))}
              placeholder="Select a category"
            />
          </div>
        ) : null}
        <Label className="flex-col items-stretch text-sm font-medium">
          Limit
          <MoneyInput
            className="min-h-11 w-full rounded-xl border border-input bg-background px-3 font-normal tabular-nums outline-none focus-visible:ring-2 focus-visible:ring-ring"
            defaultValue={budget?.amount}
            id="budget-limit"
            name="amount"
            required
          />
        </Label>
        <Label className="flex-col items-stretch text-sm font-medium">
          Currency
          <Input
            className="min-h-11 w-full rounded-xl border border-input bg-background px-3 font-normal uppercase outline-none focus-visible:ring-2 focus-visible:ring-ring"
            defaultValue={budget?.currency ?? currency}
            maxLength={3}
            name="currency"
            required
          />
        </Label>
        <div className="space-y-2 text-sm font-medium">
          <Label htmlFor="budget-period-start">Period start</Label>
          <DatePicker
            defaultValue={budget?.periodStart ?? periodStart}
            id="budget-period-start"
            maxDate={maxBudgetDate}
            name="periodStart"
          />
        </div>
        <div className="space-y-2 text-sm font-medium">
          <Label htmlFor="budget-period-end">Period end</Label>
          <DatePicker
            defaultValue={budget?.periodEnd ?? periodEnd}
            id="budget-period-end"
            maxDate={maxBudgetDate}
            name="periodEnd"
          />
        </div>
        {budget ? (
          <Input name="budgetId" type="hidden" value={budget.id} />
        ) : null}
        {!categories.length && budgetType === "category" ? (
          <p className="text-sm text-muted-foreground sm:col-span-2">
            Add an expense category in Settings before creating a budget.
          </p>
        ) : null}
      </div>
      <div
        className={
          fixedFooter
            ? "shrink-0 border-t border-border bg-surface px-5 py-4"
            : "space-y-2 sm:col-span-2"
        }
      >
        {state.message && !state.success ? (
          <p className="text-sm text-destructive" role="alert">
            {state.message}
          </p>
        ) : null}
        <Button
          className={fixedFooter ? "min-h-11 w-full" : "min-h-11"}
          disabled={pending || (budgetType === "category" && !categories.length)}
          type="submit"
        >
          {pending
            ? budget
              ? "Updating budget..."
              : "Saving budget..."
            : budget
              ? "Update budget"
              : "Create budget"}
        </Button>
      </div>
    </form>
  );
}
