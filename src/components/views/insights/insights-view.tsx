import Link from "next/link";
import {
  ChartNoAxesCombined,
  FileBarChart2,
  Tags,
  WalletCards,
} from "lucide-react";
import { MobilePageHeaderPortal } from "@/components/custom-ui/app-shell/mobile-page-header-portal";
import { CustomSelect } from "@/components/custom-ui/financial/custom-select";
import { DatePicker } from "@/components/custom-ui/financial/date-picker";
import { FinanceEmptyState } from "@/components/custom-ui/feedback/finance-empty-state";
import { divideMoneyByDays, formatMoney } from "@/lib/format-money";
import { Label } from "@/components/ui/label";
import type {
  getCashFlowTrend,
  getCategoryIncome,
  getCategorySpending,
  getReportTotals,
} from "@/infrastructure/database/repositories/finance-repository";

type Totals = Awaited<ReturnType<typeof getReportTotals>>;
type Spending = Awaited<ReturnType<typeof getCategorySpending>>;
type IncomeBreakdown = Awaited<ReturnType<typeof getCategoryIncome>>;
type CashFlowTrend = Awaited<ReturnType<typeof getCashFlowTrend>>;

function percentageWidth(value: string) {
  const parsed = Number.parseInt(value, 10);
  return Number.isInteger(parsed) && parsed >= 0 && parsed <= 100
    ? `${parsed}%`
    : "0%";
}

function formatTrendPeriod(period: string, granularity: "day" | "week" | "month") {
  const date = new Date(`${period}T00:00:00.000Z`);
  const formatted = new Intl.DateTimeFormat("en", {
    day: granularity === "month" ? undefined : "numeric",
    month: granularity === "month" ? "long" : "short",
    year: granularity === "month" ? "numeric" : undefined,
    timeZone: "UTC",
  }).format(date);
  return granularity === "week" ? `Week of ${formatted}` : formatted;
}

export function InsightsView({
  totals,
  previousTotals,
  spending,
  incomeBreakdown,
  trend,
  granularity,
  start,
  end,
  dayCount,
}: {
  totals: Totals;
  previousTotals: Totals;
  spending: Spending;
  incomeBreakdown: IncomeBreakdown;
  trend: CashFlowTrend;
  granularity: "day" | "week" | "month";
  start: string;
  end: string;
  dayCount: number;
}) {
  const now = new Date();
  const thisMonthStart = new Date(
    Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1),
  )
    .toISOString()
    .slice(0, 10);
  const thisMonthEnd = new Date(
    Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 1, 0),
  )
    .toISOString()
    .slice(0, 10);
  const lastMonthStart = new Date(
    Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 1, 1),
  )
    .toISOString()
    .slice(0, 10);
  const lastMonthEnd = new Date(
    Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 0),
  )
    .toISOString()
    .slice(0, 10);
  const thisYearStart = `${now.getUTCFullYear()}-01-01`;
  const thisYearEnd = `${now.getUTCFullYear()}-12-31`;
  const previousByCurrency = new Map(
    previousTotals.map((item) => [item.currency, item]),
  );

  return (
    <main className="mx-auto w-full max-w-7xl px-4 pb-24 pt-4 sm:px-7 lg:px-10 lg:pb-10 lg:pt-10">
      <MobilePageHeaderPortal
        action={
          <Link
            aria-label="View report and export"
            className="inline-flex size-10 items-center justify-center rounded-xl border border-border hover:bg-surface-hover focus-visible:outline-2 focus-visible:outline-ring"
            href={`/reports?start=${encodeURIComponent(start)}&end=${encodeURIComponent(end)}`}
          >
            <FileBarChart2 aria-hidden="true" className="size-4" />
          </Link>
        }
        description="Understand your patterns"
        icon="insights"
        title="Insights"
      />
      <header className="hidden flex-wrap items-end justify-between gap-4 lg:flex">
        <div>
          <p className="text-sm text-muted-foreground">Understand your patterns</p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight sm:text-3xl">
            Insights
          </h1>
        </div>
        <Link
          className="inline-flex min-h-10 items-center rounded-lg border border-border px-3 text-sm font-medium hover:bg-surface-hover focus-visible:outline-2 focus-visible:outline-ring"
          href={`/reports?start=${encodeURIComponent(start)}&end=${encodeURIComponent(end)}`}
        >
          View report and export
        </Link>
      </header>

      <form className="mt-0 flex flex-wrap items-end gap-3 lg:mt-6" method="get">
        <div className="w-44 space-y-1 text-xs font-medium">
          <Label htmlFor="insights-start-date">Start date</Label>
          <DatePicker
            className="min-h-10 rounded-lg"
            defaultValue={start}
            id="insights-start-date"
            name="start"
          />
        </div>
        <div className="w-44 space-y-1 text-xs font-medium">
          <Label htmlFor="insights-end-date">End date</Label>
          <DatePicker
            className="min-h-10 rounded-lg"
            defaultValue={end}
            id="insights-end-date"
            name="end"
          />
        </div>
        <div className="w-36 space-y-1 text-xs font-medium">
          <Label htmlFor="insights-granularity">Trend interval</Label>
          <CustomSelect
            className="min-h-10 rounded-lg"
            defaultValue={granularity}
            id="insights-granularity"
            name="granularity"
            options={[
              { value: "day", label: "Daily" },
              { value: "week", label: "Weekly" },
              { value: "month", label: "Monthly" },
            ]}
          />
        </div>
        <button
          className="min-h-10 rounded-lg bg-primary px-4 text-sm font-medium text-primary-foreground hover:bg-primary-hover focus-visible:outline-2 focus-visible:outline-ring"
          type="submit"
        >
          Apply period
        </button>
      </form>

      <div className="mt-3 flex flex-wrap gap-2 text-xs">
        <Link
          className="rounded-lg border border-border px-3 py-1.5 font-medium hover:bg-surface-hover"
          href={`/insights?start=${thisMonthStart}&end=${thisMonthEnd}&granularity=week`}
        >
          This month
        </Link>
        <Link
          className="rounded-lg border border-border px-3 py-1.5 font-medium hover:bg-surface-hover"
          href={`/insights?start=${lastMonthStart}&end=${lastMonthEnd}&granularity=week`}
        >
          Last month
        </Link>
        <Link
          className="rounded-lg border border-border px-3 py-1.5 font-medium hover:bg-surface-hover"
          href={`/insights?start=${thisYearStart}&end=${thisYearEnd}&granularity=month`}
        >
          This year
        </Link>
      </div>

      <section aria-labelledby="cash-flow-trend-heading" className="mt-8">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 className="text-lg font-semibold" id="cash-flow-trend-heading">
              Cash flow trend
            </h2>
            <p className="mt-1 text-sm text-muted-foreground">
              Income and expenses by {granularity}. Transfers are excluded.
            </p>
          </div>
          <ul aria-label="Chart legend" className="flex gap-4 text-xs">
            <li className="flex items-center gap-2">
              <span aria-hidden="true" className="size-2.5 rounded-full bg-income" />
              Income
            </li>
            <li className="flex items-center gap-2">
              <span aria-hidden="true" className="size-2.5 rounded-full bg-expense" />
              Expenses
            </li>
          </ul>
        </div>
        {trend.length ? (
          <ul className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {trend.map((item) => (
              <li
                className="rounded-xl border border-border bg-surface p-4"
                key={`${item.currency}-${item.period}`}
              >
                <h3 className="text-sm font-medium">
                  {formatTrendPeriod(item.period, granularity)}{" "}
                  <span className="text-muted-foreground">{item.currency}</span>
                </h3>
                <div className="mt-3 space-y-2 text-xs">
                  <p className="flex justify-between gap-2">
                    <span className="text-muted-foreground">Income</span>
                    <span className="font-medium tabular-nums">
                      {formatMoney(item.income, item.currency)}
                    </span>
                  </p>
                  <div
                    aria-label={`Income bar: ${item.incomeWidth}%`}
                    aria-valuemax={100}
                    aria-valuemin={0}
                    aria-valuenow={Number.parseInt(item.incomeWidth, 10)}
                    className="h-1.5 overflow-hidden rounded-full bg-muted"
                    role="progressbar"
                  >
                    <div className="h-full rounded-full bg-income" style={{ width: percentageWidth(item.incomeWidth) }} />
                  </div>
                  <p className="flex justify-between gap-2 pt-1">
                    <span className="text-muted-foreground">Expenses</span>
                    <span className="font-medium tabular-nums">
                      {formatMoney(item.expenses, item.currency)}
                    </span>
                  </p>
                  <div
                    aria-label={`Expense bar: ${item.expensesWidth}%`}
                    aria-valuemax={100}
                    aria-valuemin={0}
                    aria-valuenow={Number.parseInt(item.expensesWidth, 10)}
                    className="h-1.5 overflow-hidden rounded-full bg-muted"
                    role="progressbar"
                  >
                    <div className="h-full rounded-full bg-expense" style={{ width: percentageWidth(item.expensesWidth) }} />
                  </div>
                </div>
              </li>
            ))}
          </ul>
        ) : (
          <FinanceEmptyState
            className="mt-4"
            description="Record income or expenses to see your cash flow trend for this interval."
            headingLevel={3}
            icon={ChartNoAxesCombined}
            title="No cash flow activity"
          />
        )}
      </section>

      <section aria-labelledby="cash-flow-summary-heading" className="mt-8">
        <h2 className="text-lg font-semibold" id="cash-flow-summary-heading">
          Cash flow summary
        </h2>
        <p className="mt-1 text-sm text-muted-foreground">
          {start} through {end}. Internal transfers and adjustments are excluded.
        </p>
        {totals.length ? (
          <ul className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {totals.map((total) => {
              const prev = previousByCurrency.get(total.currency);
              const avgDailyExpense = divideMoneyByDays(total.expenses, dayCount);

              return (
                <li
                  className="rounded-2xl border border-border bg-surface p-5"
                  key={total.currency}
                >
                  <h3 className="text-sm font-medium text-muted-foreground">
                    {total.currency}
                  </h3>
                  <p className="mt-4 text-sm">
                    Income{" "}
                    <span className="float-right font-semibold tabular-nums">
                      {formatMoney(total.income, total.currency)}
                    </span>
                  </p>
                  <p className="mt-2 text-sm">
                    Expenses{" "}
                    <span className="float-right font-semibold tabular-nums">
                      {formatMoney(total.expenses, total.currency)}
                    </span>
                  </p>
                  <p className="mt-2 text-sm text-muted-foreground">
                    Avg. daily expense{" "}
                    <span className="float-right font-medium tabular-nums text-foreground">
                      {formatMoney(avgDailyExpense, total.currency)}
                    </span>
                  </p>
                  <p className="mt-3 border-t border-border pt-3 text-sm font-medium">
                    Net cash flow{" "}
                    <span className="float-right font-semibold tabular-nums">
                      {formatMoney(total.net, total.currency)}
                    </span>
                  </p>
                  {prev ? (
                    <div className="mt-3 border-t border-border pt-3 text-xs text-muted-foreground">
                      <p>Previous {dayCount}-day period:</p>
                      <p className="mt-1 flex justify-between">
                        <span>Income</span>
                        <span className="tabular-nums">
                          {formatMoney(prev.income, total.currency)}
                        </span>
                      </p>
                      <p className="mt-0.5 flex justify-between">
                        <span>Expenses</span>
                        <span className="tabular-nums">
                          {formatMoney(prev.expenses, total.currency)}
                        </span>
                      </p>
                    </div>
                  ) : null}
                </li>
              );
            })}
          </ul>
        ) : (
          <FinanceEmptyState
            className="mt-4"
            description="Income and expense totals will appear after you record activity."
            headingLevel={3}
            icon={WalletCards}
            title="No activity in this period"
          />
        )}
      </section>

      <div className="mt-8 grid gap-8 lg:grid-cols-2">
        <section aria-labelledby="spending-heading">
          <h2 className="text-lg font-semibold" id="spending-heading">
            Spending by category
          </h2>
          {spending.length ? (
            <ul className="mt-4 divide-y divide-border rounded-2xl border border-border bg-surface px-5">
              {spending.map((item, index) => (
                <li
                  className="flex min-h-14 items-center justify-between gap-4 py-3"
                  key={`${item.currency}-${item.categoryName}`}
                >
                  <span className="flex min-w-0 items-center gap-3 text-sm">
                    <span className="grid size-7 shrink-0 place-items-center rounded-full bg-muted text-xs text-muted-foreground">
                      {index + 1}
                    </span>
                    <span className="truncate">{item.categoryName}</span>
                    <span className="text-xs text-muted-foreground">{item.currency}</span>
                  </span>
                  <span className="shrink-0 text-sm font-semibold tabular-nums text-expense">
                    {formatMoney(item.total, item.currency)}
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <FinanceEmptyState
              className="mt-4"
              description="Record expenses to see how your spending is distributed by category."
              headingLevel={3}
              icon={Tags}
              title="No spending categories yet"
            />
          )}
        </section>

        <section aria-labelledby="income-breakdown-heading">
          <h2 className="text-lg font-semibold" id="income-breakdown-heading">
            Income by category
          </h2>
          {incomeBreakdown.length ? (
            <ul className="mt-4 divide-y divide-border rounded-2xl border border-border bg-surface px-5">
              {incomeBreakdown.map((item, index) => (
                <li
                  className="flex min-h-14 items-center justify-between gap-4 py-3"
                  key={`${item.currency}-${item.categoryName}`}
                >
                  <span className="flex min-w-0 items-center gap-3 text-sm">
                    <span className="grid size-7 shrink-0 place-items-center rounded-full bg-muted text-xs text-muted-foreground">
                      {index + 1}
                    </span>
                    <span className="truncate">{item.categoryName}</span>
                    <span className="text-xs text-muted-foreground">{item.currency}</span>
                  </span>
                  <span className="shrink-0 text-sm font-semibold tabular-nums text-income">
                    +{formatMoney(item.total, item.currency)}
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <FinanceEmptyState
              className="mt-4"
              description="Record income to see a breakdown by category."
              headingLevel={3}
              icon={Tags}
              title="No income categories yet"
            />
          )}
        </section>
      </div>
    </main>
  );
}
