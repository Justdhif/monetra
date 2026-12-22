"use client";

import {
  ChartNoAxesCombined,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";
import Link from "next/link";
import { useMemo, useState } from "react";
import { CustomSelect } from "@/components/custom-ui/financial/custom-select";
import { FinanceEmptyState } from "@/components/custom-ui/feedback/finance-empty-state";
import { Button } from "@/components/ui/button";
import { formatMoney } from "@/lib/format-money";

export interface YearlyFlowRow {
  currency: string;
  month: string;
  income: string;
  expenses: string;
}

const MONTH_LABELS = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
];

function scaleToBigInt(amount: string): bigint {
  const isNegative = amount.startsWith("-");
  const unsigned = isNegative ? amount.slice(1) : amount;
  const [whole = "0", fraction = ""] = unsigned.split(".");
  const scaled = BigInt(`${whole}${fraction.padEnd(4, "0").slice(0, 4)}`);
  return isNegative ? -scaled : scaled;
}

function formatScaled(scaled: bigint, currency: string): string {
  const isNegative = scaled < BigInt(0);
  const abs = isNegative ? -scaled : scaled;
  const whole = abs / BigInt(10_000);
  const frac = (abs % BigInt(10_000)).toString().padStart(4, "0");
  return formatMoney(`${isNegative ? "-" : ""}${whole}.${frac}`, currency);
}

export function CashFlowBarChart({
  rows,
  primaryCurrency,
  currentYear,
  currentMonthIndex,
}: {
  rows: YearlyFlowRow[];
  primaryCurrency: string;
  currentYear: number;
  currentMonthIndex: number;
}) {
  const currencyRows = useMemo(
    () => rows.filter((row) => row.currency === primaryCurrency),
    [rows, primaryCurrency],
  );

  const [selectedYear, setSelectedYear] = useState(currentYear);
  const [activeMonthIndex, setActiveMonthIndex] = useState<number | null>(null);
  const [mobileHalf, setMobileHalf] = useState<0 | 1>(
    currentMonthIndex >= 6 ? 1 : 0,
  );

  const availableYears = useMemo(() => {
    const minYear = Math.min(currentYear - 5, selectedYear);
    const maxYear = Math.max(currentYear + 2, selectedYear);
    const years = new Set<number>();

    for (let y = minYear; y <= maxYear; y++) {
      years.add(y);
    }

    for (const row of currencyRows) {
      const year = Number.parseInt(row.month.slice(0, 4), 10);
      if (Number.isFinite(year)) {
        years.add(year);
      }
    }

    return Array.from(years).sort((a, b) => b - a);
  }, [currencyRows, currentYear, selectedYear]);

  const monthlyData = useMemo(() => {
    const byMonth = new Map<string, YearlyFlowRow>();
    for (const row of currencyRows) {
      if (row.month.startsWith(`${selectedYear}-`)) {
        byMonth.set(row.month, row);
      }
    }

    const items = MONTH_LABELS.map((label, index) => {
      const monthKey = `${selectedYear}-${String(index + 1).padStart(2, "0")}`;
      const match = byMonth.get(monthKey);
      const income = match ? scaleToBigInt(match.income) : BigInt(0);
      const expenses = match ? scaleToBigInt(match.expenses) : BigInt(0);

      return {
        index,
        label,
        monthKey,
        income,
        expenses,
      };
    });

    const maxScaled = items.reduce(
      (max, item) => {
        const pairMax = item.income > item.expenses ? item.income : item.expenses;
        return pairMax > max ? pairMax : max;
      },
      BigInt(0),
    );
    const totalIncome = items.reduce((sum, item) => sum + item.income, BigInt(0));
    const totalExpenses = items.reduce(
      (sum, item) => sum + item.expenses,
      BigInt(0),
    );

    return { items, maxScaled, totalIncome, totalExpenses };
  }, [currencyRows, selectedYear]);

  const activeMonth =
    activeMonthIndex !== null ? monthlyData.items[activeMonthIndex] : null;
  const mobileSlice =
    mobileHalf === 0
      ? monthlyData.items.slice(0, 6)
      : monthlyData.items.slice(6, 12);

  function handleMobilePrev() {
    setActiveMonthIndex(null);
    if (mobileHalf === 1) {
      setMobileHalf(0);
    } else {
      setSelectedYear((prev) => prev - 1);
      setMobileHalf(1);
    }
  }

  function handleMobileNext() {
    setActiveMonthIndex(null);
    if (mobileHalf === 0) {
      setMobileHalf(1);
    } else {
      setSelectedYear((prev) => prev + 1);
      setMobileHalf(0);
    }
  }

  function handleDesktopPrev() {
    setActiveMonthIndex(null);
    setSelectedYear((prev) => prev - 1);
  }

  function handleDesktopNext() {
    setActiveMonthIndex(null);
    setSelectedYear((prev) => prev + 1);
  }

  function renderMonthBar(item: (typeof monthlyData.items)[number]) {
    const incomePct =
      item.income > BigInt(0)
        ? Math.max(
            4,
            Number((item.income * BigInt(100)) / monthlyData.maxScaled),
          )
        : 0;
    const expensePct =
      item.expenses > BigInt(0)
        ? Math.max(
            4,
            Number((item.expenses * BigInt(100)) / monthlyData.maxScaled),
          )
        : 0;
    const isActive = activeMonthIndex === item.index;

    return (
      <button
        aria-label={`${item.label} ${selectedYear}: Income ${formatScaled(item.income, primaryCurrency)}, Expenses ${formatScaled(item.expenses, primaryCurrency)}`}
        className={`group flex h-full flex-col items-center justify-end gap-2 rounded-lg px-1 py-1.5 transition-colors focus-visible:outline-2 focus-visible:outline-ring ${
          isActive ? "bg-surface-hover" : "hover:bg-surface-hover/60"
        }`}
        key={item.monthKey}
        onClick={() =>
          setActiveMonthIndex((prev) => (prev === item.index ? null : item.index))
        }
        onMouseEnter={() => setActiveMonthIndex(item.index)}
        onMouseLeave={() => setActiveMonthIndex(null)}
        type="button"
      >
        <div className="flex h-40 w-full items-end justify-center gap-1 border-b border-border pb-1">
          <div
            className="w-2.5 rounded-t-sm bg-income transition-all sm:w-3"
            style={{ height: `${incomePct}%` }}
          />
          <div
            className="w-2.5 rounded-t-sm bg-expense transition-all sm:w-3"
            style={{ height: `${expensePct}%` }}
          />
        </div>
        <span className="text-[11px] font-medium text-muted-foreground group-hover:text-foreground">
          {item.label}
        </span>
      </button>
    );
  }

  return (
    <section
      aria-labelledby="cash-flow-heading"
      className="flex h-full flex-col rounded-2xl border border-border bg-surface p-5 sm:p-6"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2
            className="text-base font-semibold text-foreground"
            id="cash-flow-heading"
          >
            Cash flow trend
          </h2>
          <p className="mt-0.5 text-xs text-muted-foreground">
            Monthly income & expenses in {selectedYear} ({primaryCurrency})
          </p>
        </div>

        <Link
          className="text-xs font-medium text-primary underline-offset-4 hover:underline"
          href={`/insights?start=${selectedYear}-01-01&end=${selectedYear}-12-31&granularity=month`}
        >
          Details
        </Link>
      </div>

      <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-background/60 px-3.5 py-2.5 text-xs">
        {activeMonth ? (
          <>
            <span className="font-semibold text-foreground">
              {activeMonth.label} {selectedYear}
            </span>
            <div className="flex flex-wrap items-center gap-4 tabular-nums">
              <span className="text-income">
                Income: {formatScaled(activeMonth.income, primaryCurrency)}
              </span>
              <span className="text-expense">
                Expenses: {formatScaled(activeMonth.expenses, primaryCurrency)}
              </span>
            </div>
          </>
        ) : (
          <>
            <div className="flex items-center gap-4 text-muted-foreground">
              <span className="inline-flex items-center gap-1.5">
                <span
                  aria-hidden="true"
                  className="size-2 rounded-full bg-income"
                />
                Income
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span
                  aria-hidden="true"
                  className="size-2 rounded-full bg-expense"
                />
                Expenses
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-4 tabular-nums">
              <span className="text-income">
                +{formatScaled(monthlyData.totalIncome, primaryCurrency)}
              </span>
              <span className="text-expense">
                −{formatScaled(monthlyData.totalExpenses, primaryCurrency)}
              </span>
            </div>
          </>
        )}
      </div>

      <div className="mt-4 flex items-center justify-between gap-2">
        <div className="flex w-full items-center justify-between gap-2 sm:hidden">
          <Button
            aria-label="Previous 6 months"
            className="size-8 shrink-0 rounded-lg"
            onClick={handleMobilePrev}
            size="icon-sm"
            type="button"
            variant="outline"
          >
            <ChevronLeft aria-hidden="true" className="size-4" />
          </Button>

          <div className="flex items-center gap-0.5">
            <span className="text-xs font-medium text-muted-foreground">
              {mobileHalf === 0 ? "Jan – Jun" : "Jul – Dec"}
            </span>
            <CustomSelect
              aria-label="Select year"
              onValueChange={(value) => {
                setSelectedYear(Number.parseInt(value, 10));
                setActiveMonthIndex(null);
              }}
              options={availableYears.map((year) => ({
                value: String(year),
                label: String(year),
              }))}
              value={String(selectedYear)}
              variant="inline"
            />
          </div>

          <Button
            aria-label="Next 6 months"
            className="size-8 shrink-0 rounded-lg"
            onClick={handleMobileNext}
            size="icon-sm"
            type="button"
            variant="outline"
          >
            <ChevronRight aria-hidden="true" className="size-4" />
          </Button>
        </div>

        <div className="hidden w-full items-center justify-between gap-2 sm:flex">
          <Button
            aria-label="Previous year"
            className="size-8 shrink-0 rounded-lg"
            onClick={handleDesktopPrev}
            size="icon-sm"
            type="button"
            variant="outline"
          >
            <ChevronLeft aria-hidden="true" className="size-4" />
          </Button>

          <div className="flex items-center gap-0.5">
            <span className="text-xs font-medium text-muted-foreground">
              Jan – Dec
            </span>
            <CustomSelect
              aria-label="Select year"
              onValueChange={(value) => {
                setSelectedYear(Number.parseInt(value, 10));
                setActiveMonthIndex(null);
              }}
              options={availableYears.map((year) => ({
                value: String(year),
                label: String(year),
              }))}
              value={String(selectedYear)}
              variant="inline"
            />
          </div>

          <Button
            aria-label="Next year"
            className="size-8 shrink-0 rounded-lg"
            onClick={handleDesktopNext}
            size="icon-sm"
            type="button"
            variant="outline"
          >
            <ChevronRight aria-hidden="true" className="size-4" />
          </Button>
        </div>
      </div>

      {monthlyData.maxScaled > BigInt(0) ? (
        <div className="mt-4 flex-1">
          <div className="grid h-52 grid-cols-6 items-end gap-1.5 sm:hidden">
            {mobileSlice.map(renderMonthBar)}
          </div>

          <div className="hidden h-52 grid-cols-12 items-end gap-2 sm:grid sm:gap-2.5">
            {monthlyData.items.map(renderMonthBar)}
          </div>
        </div>
      ) : (
        <FinanceEmptyState
          className="mt-4 flex-1"
          description={`Record income or expenses to see your cash flow for ${selectedYear}.`}
          headingLevel={3}
          icon={ChartNoAxesCombined}
          title="No cash flow activity"
        />
      )}
    </section>
  );
}
