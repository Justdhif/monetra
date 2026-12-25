import {
  ArrowDownLeft,
  ArrowLeftRight,
  ArrowUpRight,
  ChartPie,
  FileBarChart2,
  PiggyBank,
  Plus,
  ReceiptText,
} from "lucide-react";
import Link from "next/link";
import { BalanceVisibilityCard } from "@/components/custom-ui/financial/balance-visibility-card";
import { CashFlowBarChart } from "@/components/custom-ui/financial/cash-flow-bar-chart";
import { FinanceEmptyState } from "@/components/custom-ui/feedback/finance-empty-state";
import { MetricSparkline } from "@/components/custom-ui/financial/metric-sparkline";
import { TransactionListItem } from "@/components/custom-ui/financial/transaction-list-item";
import { TransactionModal } from "@/components/custom-ui/financial/transaction-modal";
import { MobilePageHeaderPortal } from "@/components/custom-ui/app-shell/mobile-page-header-portal";
import type { AttachmentItem } from "@/components/custom-ui/financial/transaction-attachments";
import type {
  getBudgets,
  getCategories,
  getCategorySpending,
  getDashboardData,
} from "@/infrastructure/database/repositories/finance-repository";
import { formatMoney } from "@/lib/format-money";

type DashboardData = Awaited<ReturnType<typeof getDashboardData>>;
type BudgetList = Awaited<ReturnType<typeof getBudgets>>;
type SpendingList = Awaited<ReturnType<typeof getCategorySpending>>;
type CategoryList = Awaited<ReturnType<typeof getCategories>>;

const budgetBarStyles: Record<string, string> = {
  safe: "bg-primary",
  warning: "bg-warning",
  exceeded: "bg-expense",
};

const budgetBadgeStyles: Record<string, string> = {
  safe: "bg-primary-muted text-primary",
  warning: "bg-surface-elevated text-warning",
  exceeded: "bg-destructive/10 text-expense",
};

function barWidth(value: string) {
  const parsed = Number.parseInt(value, 10);
  return Number.isInteger(parsed) && parsed >= 0 && parsed <= 100
    ? `${parsed}%`
    : "0%";
}

function scaleMoney(amount: string): bigint {
  const isNegative = amount.startsWith("-");
  const unsigned = isNegative ? amount.slice(1) : amount;
  const [whole = "0", fraction = ""] = unsigned.split(".");
  const scaled = BigInt(`${whole}${fraction.padEnd(4, "0").slice(0, 4)}`);
  return isNegative ? -scaled : scaled;
}

function computeComparison(
  currentStr: string,
  previousStr: string,
): {
  trend: "up" | "down" | "flat";
  percentageLabel: string;
} {
  const current = scaleMoney(currentStr);
  const previous = scaleMoney(previousStr);

  if (current === previous) {
    return { trend: "flat", percentageLabel: "0%" };
  }

  if (previous === BigInt(0)) {
    return current > BigInt(0)
      ? { trend: "up", percentageLabel: "+100%" }
      : { trend: "down", percentageLabel: "-100%" };
  }

  const diff = current - previous;
  const absPrev = previous < BigInt(0) ? -previous : previous;
  const tenths = (diff * BigInt(1000)) / absPrev;
  const whole = tenths / BigInt(10);
  const frac = (tenths < BigInt(0) ? -tenths : tenths) % BigInt(10);
  const formatted = frac === BigInt(0) ? `${whole}` : `${whole}.${frac}`;

  if (diff > BigInt(0)) {
    return { trend: "up", percentageLabel: `+${formatted}%` };
  }
  if (diff < BigInt(0)) {
    return { trend: "down", percentageLabel: `${formatted}%` };
  }
  return { trend: "flat", percentageLabel: "0%" };
}

export function DashboardView({
  data,
  budgets,
  spending,
  categories,
  attachmentsByTransaction,
  currentMonthIndex,
  currentMonthLabel,
  currentYear,
  monthKeys,
  defaultCurrency,
}: {
  data: DashboardData;
  budgets: BudgetList;
  spending: SpendingList;
  categories: CategoryList;
  attachmentsByTransaction: Record<string, AttachmentItem[]>;
  currentMonthIndex: number;
  currentMonthLabel: string;
  currentYear: number;
  monthKeys: string[];
  defaultCurrency: string;
}) {
  const formattedBalances = data.balanceGroups.map(({ balance, currency }) => ({
    currency,
    formatted: formatMoney(balance, currency),
  }));

  const netCashFlowSummary = data.monthlyTotals.map((monthly) => {
    const scaledNet = scaleMoney(monthly.net);
    return {
      currency: monthly.currency,
      formatted: formatMoney(monthly.net, monthly.currency),
      isPositive: scaledNet > BigInt(0),
      isNegative: scaledNet < BigInt(0),
    };
  });

  const spendingTotalsByCurrency = new Map<string, bigint>();
  for (const item of spending) {
    const prev = spendingTotalsByCurrency.get(item.currency) ?? BigInt(0);
    spendingTotalsByCurrency.set(item.currency, prev + scaleMoney(item.total));
  }

  const formattedAccounts = data.accounts.map((account) => ({
    id: account.id,
    name: account.name,
    type: account.type,
    currency: account.currency,
    formattedBalance: formatMoney(account.balance, account.currency),
  }));
  const formattedManagementAccounts = data.allAccounts.map((account) => ({
    id: account.id,
    name: account.name,
    type: account.type,
    currency: account.currency,
    isArchived: account.isArchived,
    formattedBalance: formatMoney(account.balance, account.currency),
  }));

  const primaryCurrency =
    data.monthlyTotals[0]?.currency ?? data.balanceGroups[0]?.currency ?? "IDR";
  const currentPrimary = data.monthlyTotals.find(
    (item) => item.currency === primaryCurrency,
  ) ?? { currency: primaryCurrency, income: "0", expenses: "0", net: "0" };
  const previousPrimary = data.previousMonthTotals.find(
    (item) => item.currency === primaryCurrency,
  ) ?? { currency: primaryCurrency, income: "0", expenses: "0", net: "0" };

  const flowByMonth = new Map(
    data.monthlyFlow
      .filter((item) => item.currency === primaryCurrency)
      .map((item) => [item.month, item]),
  );

  const incomeSeries = monthKeys.map((key) => {
    const row = flowByMonth.get(key);
    return row ? Number(row.income) : 0;
  });
  const expensesSeries = monthKeys.map((key) => {
    const row = flowByMonth.get(key);
    return row ? Number(row.expenses) : 0;
  });
  const netSeries = monthKeys.map((key) => {
    const row = flowByMonth.get(key);
    return row ? Number(row.income) - Number(row.expenses) : 0;
  });

  const incomeComparison = computeComparison(
    currentPrimary.income,
    previousPrimary.income,
  );
  const expensesComparison = computeComparison(
    currentPrimary.expenses,
    previousPrimary.expenses,
  );
  const netComparison = computeComparison(
    currentPrimary.net,
    previousPrimary.net,
  );

  return (
    <main className="mx-auto w-full max-w-7xl px-4 pb-24 pt-4 sm:px-7 lg:px-10 lg:pb-10 lg:pt-10">
      <MobilePageHeaderPortal
        action={
          <div className="flex items-center gap-2">
            <Link
              aria-label="View reports"
              className="inline-flex size-10 items-center justify-center rounded-xl border border-border bg-surface text-foreground hover:bg-surface-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
              href="/reports"
            >
              <FileBarChart2 aria-hidden="true" className="size-4" />
            </Link>
            <TransactionModal
              accounts={data.accounts}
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
          </div>
        }
      />
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <div className="hidden items-center gap-2.5 lg:flex">
            <p className="text-xs font-medium uppercase tracking-[0.14em] text-muted-foreground">
              {currentMonthLabel}
            </p>
            <span className="size-1 rounded-full bg-border" />
            <p className="text-xs text-muted-foreground">
              Your money, in focus
            </p>
          </div>
          <h1 className="mt-1.5 text-2xl font-semibold tracking-tight text-foreground sm:text-3xl">
            Overview
          </h1>
        </div>
        <div className="flex items-center gap-2.5">
          <Link
            className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-border bg-surface px-4 text-sm font-medium text-foreground transition-colors hover:bg-surface-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
            href="/reports"
          >
            <FileBarChart2
              aria-hidden="true"
              className="size-4 text-muted-foreground"
            />
            Reports
          </Link>
          <Link
            className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-primary px-4 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
            href="/transactions#add-transaction"
          >
            <Plus aria-hidden="true" className="size-4" />
            Add transaction
          </Link>
        </div>
      </header>

      <BalanceVisibilityCard
        accounts={formattedAccounts}
        balances={formattedBalances}
        defaultCurrency={defaultCurrency}
        managementAccounts={formattedManagementAccounts}
        netCashFlow={netCashFlowSummary}
      />

      <section
        aria-label="This month's cash flow"
        className="-mx-4 mt-5 flex snap-x snap-mandatory scroll-px-4 gap-3 overflow-x-auto px-4 pb-1 sm:mx-0 sm:grid sm:grid-cols-3 sm:gap-4 sm:overflow-visible sm:px-0 sm:pb-0 sm:scroll-px-0"
      >
        <article className="min-w-[78%] shrink-0 snap-start rounded-2xl border border-border bg-surface p-5 sm:min-w-0">
          <div className="flex items-center justify-between gap-3">
            <p className="text-sm font-medium text-muted-foreground">
              Income this month
            </p>
            <span className="grid size-8 place-items-center rounded-lg bg-primary-muted text-income">
              <ArrowDownLeft aria-hidden="true" className="size-4" />
            </span>
          </div>
          <div className="mt-4 space-y-1">
            {data.monthlyTotals.length ? (
              data.monthlyTotals.map((monthly) => (
                <p
                  className="text-xl font-semibold tracking-tight tabular-nums text-foreground sm:text-2xl"
                  key={monthly.currency}
                >
                  {formatMoney(monthly.income, monthly.currency)}
                </p>
              ))
            ) : (
              <p className="text-xl font-semibold tabular-nums text-muted-foreground sm:text-2xl">
                Rp 0
              </p>
            )}
          </div>
          <MetricSparkline
            percentageLabel={incomeComparison.percentageLabel}
            points={incomeSeries}
            trend={incomeComparison.trend}
          />
        </article>

        <article className="min-w-[78%] shrink-0 snap-start rounded-2xl border border-border bg-surface p-5 sm:min-w-0">
          <div className="flex items-center justify-between gap-3">
            <p className="text-sm font-medium text-muted-foreground">
              Expenses this month
            </p>
            <span className="grid size-8 place-items-center rounded-lg bg-destructive/10 text-expense">
              <ArrowUpRight aria-hidden="true" className="size-4" />
            </span>
          </div>
          <div className="mt-4 space-y-1">
            {data.monthlyTotals.length ? (
              data.monthlyTotals.map((monthly) => (
                <p
                  className="text-xl font-semibold tracking-tight tabular-nums text-foreground sm:text-2xl"
                  key={monthly.currency}
                >
                  {formatMoney(monthly.expenses, monthly.currency)}
                </p>
              ))
            ) : (
              <p className="text-xl font-semibold tabular-nums text-muted-foreground sm:text-2xl">
                Rp 0
              </p>
            )}
          </div>
          <MetricSparkline
            percentageLabel={expensesComparison.percentageLabel}
            points={expensesSeries}
            trend={expensesComparison.trend}
          />
        </article>

        <article className="min-w-[78%] shrink-0 snap-start rounded-2xl border border-border bg-surface p-5 sm:min-w-0">
          <div className="flex items-center justify-between gap-3">
            <p className="text-sm font-medium text-muted-foreground">
              Net cash flow
            </p>
            <span className="grid size-8 place-items-center rounded-lg bg-surface-elevated text-transfer">
              <ArrowLeftRight aria-hidden="true" className="size-4" />
            </span>
          </div>
          <div className="mt-4 space-y-1">
            {data.monthlyTotals.length ? (
              data.monthlyTotals.map((monthly) => {
                const scaled = scaleMoney(monthly.net);
                return (
                  <p
                    className={`text-xl font-semibold tracking-tight tabular-nums sm:text-2xl ${
                      scaled > BigInt(0)
                        ? "text-income"
                        : scaled < BigInt(0)
                          ? "text-expense"
                          : "text-foreground"
                    }`}
                    key={monthly.currency}
                  >
                    {scaled > BigInt(0) ? "+" : ""}
                    {formatMoney(monthly.net, monthly.currency)}
                  </p>
                );
              })
            ) : (
              <p className="text-xl font-semibold tabular-nums text-muted-foreground sm:text-2xl">
                Rp 0
              </p>
            )}
          </div>
          <MetricSparkline
            percentageLabel={netComparison.percentageLabel}
            points={netSeries}
            trend={netComparison.trend}
          />
        </article>
      </section>

      <div className="mt-6 grid gap-6 lg:grid-cols-12">
        <div className="min-w-0 lg:col-span-7">
          <CashFlowBarChart
            currentMonthIndex={currentMonthIndex}
            currentYear={currentYear}
            primaryCurrency={primaryCurrency}
            rows={data.yearlyFlow}
          />
        </div>

        <section
          aria-labelledby="recent-heading"
          className="flex h-full flex-col rounded-2xl border border-border bg-surface p-5 sm:p-6 lg:col-span-5"
        >
          <div className="flex items-center justify-between gap-3">
            <div>
              <h2
                className="text-base font-semibold text-foreground"
                id="recent-heading"
              >
                Recent transactions
              </h2>
              <p className="mt-0.5 text-xs text-muted-foreground">
                Latest account activity
              </p>
            </div>
            <Link
              className="text-xs font-medium text-primary underline-offset-4 hover:underline"
              href="/transactions"
            >
              View all
            </Link>
          </div>

          {data.recentTransactions.length ? (
            <ul className="mt-4 flex-1 divide-y divide-border">
              {data.recentTransactions.map((transaction) => (
                <li key={transaction.id}>
                  <TransactionListItem
                    accounts={data.accounts}
                    budgets={budgets}
                    attachments={attachmentsByTransaction[transaction.id] ?? []}
                    categories={categories}
                    transaction={transaction}
                  />
                </li>
              ))}
            </ul>
          ) : (
            <FinanceEmptyState
              className="mt-4 flex-1"
              description="Recent activity will appear once you record a transaction."
              headingLevel={3}
              icon={ReceiptText}
              title="No transactions yet"
            />
          )}
        </section>
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-12">
        <section
          aria-labelledby="spending-breakdown-heading"
          className="flex h-full flex-col rounded-2xl border border-border bg-surface p-5 sm:p-6 lg:col-span-7"
        >
          <div className="flex items-center justify-between gap-3">
            <div>
              <h2
                className="text-base font-semibold text-foreground"
                id="spending-breakdown-heading"
              >
                Spending breakdown
              </h2>
              <p className="mt-0.5 text-xs text-muted-foreground">
                Top expense categories this month
              </p>
            </div>
            <Link
              className="text-xs font-medium text-primary underline-offset-4 hover:underline"
              href="/insights"
            >
              Full insights
            </Link>
          </div>

          {spending.length ? (
            <ul className="mt-5 space-y-4">
              {spending.slice(0, 5).map((item) => {
                const currencyTotal =
                  spendingTotalsByCurrency.get(item.currency) ?? BigInt(0);
                const itemAmount = scaleMoney(item.total);
                const share =
                  currencyTotal > BigInt(0)
                    ? Number((itemAmount * BigInt(100)) / currencyTotal)
                    : 0;

                return (
                  <li key={`${item.currency}-${item.categoryName}`}>
                    <div className="flex items-center justify-between gap-3 text-sm">
                      <span className="truncate font-medium text-foreground">
                        {item.categoryName}
                      </span>
                      <span className="shrink-0 tabular-nums text-foreground">
                        <span className="font-semibold">
                          {formatMoney(item.total, item.currency)}
                        </span>
                        <span className="ml-2 text-xs text-muted-foreground">
                          {share}%
                        </span>
                      </span>
                    </div>
                    <div
                      aria-hidden="true"
                      className="mt-2 h-1.5 overflow-hidden rounded-full bg-muted"
                    >
                      <div
                        className="h-full rounded-full bg-expense"
                        style={{
                          width: `${Math.min(100, Math.max(4, share))}%`,
                        }}
                      />
                    </div>
                  </li>
                );
              })}
            </ul>
          ) : (
            <FinanceEmptyState
              className="mt-5 flex-1"
              description="Expense categories will appear here after you record spending."
              headingLevel={3}
              icon={ChartPie}
              title="No categorized expenses"
            />
          )}
        </section>

        <section
          aria-labelledby="budget-summary-heading"
          className="flex h-full flex-col rounded-2xl border border-border bg-surface p-5 sm:p-6 lg:col-span-5"
        >
          <div className="flex items-center justify-between gap-3">
            <div>
              <h2
                className="text-base font-semibold text-foreground"
                id="budget-summary-heading"
              >
                Budget summary
              </h2>
              <p className="mt-0.5 text-xs text-muted-foreground">
                Monthly spending limits
              </p>
            </div>
            <Link
              className="text-xs font-medium text-primary underline-offset-4 hover:underline"
              href="/budgets"
            >
              Manage
            </Link>
          </div>

          {budgets.length ? (
            <ul className="mt-4 space-y-4">
              {budgets.slice(0, 3).map((budget) => (
                <li
                  className="rounded-xl border border-border bg-background/60 p-3.5"
                  key={budget.id}
                >
                  <div className="flex items-center justify-between gap-2">
                    <p className="truncate text-sm font-medium text-foreground">
                      {budget.name}
                    </p>
                    <span
                      className={`rounded-full px-2 py-0.5 text-[11px] font-medium capitalize ${
                        budgetBadgeStyles[budget.status] ??
                        "bg-surface-elevated text-muted-foreground"
                      }`}
                    >
                      {budget.status}
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-muted-foreground">
                    {budget.categoryName}
                  </p>
                  <div
                    aria-label={`${budget.progress}% of ${budget.name} budget used`}
                    aria-valuemax={100}
                    aria-valuemin={0}
                    aria-valuenow={Number.parseInt(budget.progress, 10) || 0}
                    className="mt-2.5 h-1.5 overflow-hidden rounded-full bg-muted"
                    role="progressbar"
                  >
                    <div
                      className={`h-full rounded-full ${
                        budgetBarStyles[budget.status] ?? "bg-primary"
                      }`}
                      style={{ width: barWidth(budget.progress) }}
                    />
                  </div>
                  <p className="mt-2 flex justify-between text-xs tabular-nums">
                    <span className="font-medium text-foreground">
                      {formatMoney(budget.used, budget.currency)} used
                    </span>
                    <span className="text-muted-foreground">
                      of {formatMoney(budget.amount, budget.currency)}
                    </span>
                  </p>
                </li>
              ))}
            </ul>
          ) : (
            <FinanceEmptyState
              className="mt-4"
              description="Create an optional spending limit when you are ready."
              headingLevel={3}
              icon={PiggyBank}
              title="No budgets yet"
            />
          )}
        </section>
      </div>
    </main>
  );
}
