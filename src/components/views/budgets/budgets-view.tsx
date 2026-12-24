import { deleteBudgetAction } from "@/app/(app)/actions";
import { BudgetOverview } from "@/components/custom-ui/financial/budget-overview";
import {
  DesktopBudgetFilters,
  MobileBudgetControls,
} from "@/components/custom-ui/financial/budget-filters";
import { BudgetModal } from "@/components/custom-ui/financial/budget-modal";
import { MobilePageHeaderPortal } from "@/components/custom-ui/app-shell/mobile-page-header-portal";
import { FinanceActionForm } from "@/components/custom-ui/feedback/finance-action-form";
import { FinanceEmptyState } from "@/components/custom-ui/feedback/finance-empty-state";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { formatMoney } from "@/lib/format-money";
import type { BudgetOverviewSummary } from "@/lib/budget-overview";
import { Pencil, PiggyBank, Plus } from "lucide-react";
import type {
  getBudgets,
  getCategories,
} from "@/infrastructure/database/repositories/finance-repository";

type BudgetList = Awaited<ReturnType<typeof getBudgets>>;
type CategoryList = Awaited<ReturnType<typeof getCategories>>;

const statusClassNames: Record<string, string> = {
  safe: "text-success",
  warning: "text-warning",
  exceeded: "text-expense",
};

function percentageWidth(progress: string) {
  const parsed = Number.parseInt(progress, 10);
  if (!Number.isInteger(parsed) || parsed < 0 || parsed > 100) return "0%";
  return `${parsed}%`;
}

export function BudgetsView({
  budgets,
  categories,
  currency,
  categoryId,
  hasBudgets,
  overview,
  periodStart,
  periodEnd,
  query,
  selectedMonth,
  selectedEndDate,
  selectedStartDate,
  sort,
  status,
}: {
  budgets: BudgetList;
  categories: CategoryList;
  categoryId: string;
  currency: string;
  hasBudgets: boolean;
  overview: BudgetOverviewSummary;
  periodStart: string;
  periodEnd: string;
  query: string;
  selectedMonth: string;
  selectedEndDate: string;
  selectedStartDate: string;
  sort: "newest" | "oldest" | "name_asc";
  status: string;
}) {
  const expenseCategories = categories.filter(
    (category) => category.type === "expense",
  );
  const filterParams = new URLSearchParams();
  if (query) filterParams.set("q", query);
  if (categoryId) filterParams.set("category", categoryId);
  if (status) filterParams.set("status", status);
  if (sort !== "newest") filterParams.set("sort", sort);

  return (
    <main className="mx-auto w-full max-w-7xl px-4 pb-24 pt-4 sm:px-7 lg:px-10 lg:pb-10 lg:pt-10">
      <MobilePageHeaderPortal
        action={
          <BudgetModal
            categories={expenseCategories}
            currency={currency}
            periodEnd={periodEnd}
            periodStart={periodStart}
            triggerClassName="size-10 min-h-10 rounded-xl p-0"
            triggerContent={
              <>
                <Plus aria-hidden="true" className="size-4" />
                <span className="sr-only">Add budget</span>
              </>
            }
          />
        }
        description="A gentle spending guide"
        icon="budgets"
        title="Budgets"
      />
      <header className="hidden flex-col gap-4 lg:flex lg:flex-row lg:items-end lg:justify-between">
        <div>
          <p className="text-sm text-muted-foreground">A gentle spending guide</p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight sm:text-3xl">
            Budgets
          </h1>
        </div>
        <BudgetModal
          categories={expenseCategories}
          currency={currency}
          periodEnd={periodEnd}
          periodStart={periodStart}
          triggerClassName="min-h-10 w-full gap-2 sm:w-auto"
          triggerLabel="Create budget"
        />
      </header>

      <div className="mt-0 grid gap-8 lg:mt-7 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <div className="min-w-0">
          <BudgetOverview
            filterParams={filterParams.toString()}
            overview={overview}
            selectedMonth={selectedMonth}
          />

          <section
            aria-labelledby="budget-list-heading"
            className="mt-8 min-w-0"
          >
            <h2 className="sr-only" id="budget-list-heading">
              Budgets overlapping {selectedStartDate} to {selectedEndDate}
            </h2>
            <MobileBudgetControls
              categories={categories}
              categoryId={categoryId}
              query={query}
              selectedEndDate={selectedEndDate}
              selectedStartDate={selectedStartDate}
              sort={sort}
              status={status}
            />

            {budgets.length ? (
              <ul className="grid gap-4">
                {budgets.map((budget) => (
                  <li
                    className="rounded-2xl border border-border bg-surface p-5"
                    key={budget.id}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <h3 className="truncate font-semibold">{budget.name}</h3>
                        <p className="mt-1 text-sm text-muted-foreground">
                          {budget.categoryName ?? "Transaction-specific"} ·{" "}
                          {budget.currency}
                        </p>
                      </div>
                      <div className="flex shrink-0 items-center gap-1">
                        <BudgetModal
                          budget={budget}
                          categories={expenseCategories}
                          currency={currency}
                          periodEnd={periodEnd}
                          periodStart={periodStart}
                          triggerClassName="size-9 min-h-9 p-0"
                          triggerContent={
                            <>
                              <Pencil aria-hidden="true" className="size-4" />
                              <span className="sr-only">Edit {budget.name}</span>
                            </>
                          }
                          triggerVariant="ghost"
                        />
                        <FinanceActionForm action={deleteBudgetAction}>
                          <Input
                            name="budgetId"
                            type="hidden"
                            value={budget.id}
                          />
                          <Button
                            aria-label={`Delete ${budget.name}`}
                            className="min-h-9"
                            type="submit"
                            variant="ghost"
                          >
                            Delete
                          </Button>
                        </FinanceActionForm>
                      </div>
                    </div>
                    <div className="mt-5 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-2">
                      <div>
                        <p className="text-lg font-semibold tabular-nums">
                          {formatMoney(budget.used, budget.currency)}
                        </p>
                        <p className="mt-1 text-xs text-muted-foreground">
                          of {formatMoney(budget.amount, budget.currency)} limit
                        </p>
                      </div>
                      <p
                        className={`text-xs font-medium capitalize ${statusClassNames[budget.status] ?? "text-muted-foreground"}`}
                      >
                        {budget.status}
                      </p>
                    </div>
                    <div
                      aria-label={`${budget.progress}% of budget used`}
                      aria-valuemax={100}
                      aria-valuemin={0}
                      aria-valuenow={Number.parseInt(budget.progress, 10)}
                      className="mt-3 h-2 overflow-hidden rounded-full bg-muted"
                      role="progressbar"
                    >
                      <div
                        className={`h-full rounded-full ${
                          budget.status === "exceeded"
                            ? "bg-expense"
                            : budget.status === "warning"
                              ? "bg-warning"
                              : "bg-primary"
                        }`}
                        style={{ width: percentageWidth(budget.progress) }}
                      />
                    </div>
                    <p className="mt-3 text-xs text-muted-foreground">
                      Remaining {formatMoney(budget.remaining, budget.currency)} ·{" "}
                      {budget.periodStart} to {budget.periodEnd}
                    </p>
                  </li>
                ))}
              </ul>
            ) : (
              <FinanceEmptyState
                className="mt-4"
                description={
                  hasBudgets
                    ? "Adjust the date range or filters to find a budget."
                    : "Create a budget to keep an eye on category spending."
                }
                headingLevel={3}
                icon={PiggyBank}
                title={hasBudgets ? "No budgets match these filters" : "No budgets yet"}
              />
            )}
          </section>
        </div>

        <DesktopBudgetFilters
          categories={categories}
          categoryId={categoryId}
          query={query}
          selectedEndDate={selectedEndDate}
          selectedStartDate={selectedStartDate}
          sort={sort}
          status={status}
        />
      </div>
    </main>
  );
}
