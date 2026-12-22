"use client";

import {
  ArrowUpRight,
  ChartNoAxesColumnIncreasing,
  ChevronDown,
  PiggyBank,
} from "lucide-react";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { CustomSelect } from "@/components/custom-ui/financial/custom-select";
import { Button } from "@/components/ui/button";
import {
  Popover,
  PopoverContent,
  PopoverTitle,
  PopoverTrigger,
} from "@/components/ui/popover";
import { formatMoney } from "@/lib/format-money";
import type { BudgetOverviewSummary } from "@/lib/budget-overview";
import { monthEndDate, monthStartDate } from "@/lib/date-range";

const MIN_YEAR = 1900;
const MAX_YEAR = 2100;
const months = Array.from({ length: 12 }, (_, monthIndex) => ({
  monthIndex,
  label: new Intl.DateTimeFormat("id-ID", {
    month: "long",
    timeZone: "UTC",
  }).format(new Date(Date.UTC(2020, monthIndex, 1))),
}));
const yearOptions = Array.from(
  { length: MAX_YEAR - MIN_YEAR + 1 },
  (_, index) => {
    const year = String(MIN_YEAR + index);
    return { value: year, label: year };
  },
);

function formatMonthLabel(month: string) {
  const [year, monthNumber] = month.split("-").map(Number);
  return new Intl.DateTimeFormat("id-ID", {
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(Date.UTC(year, monthNumber - 1, 1)));
}

function getCurrentMonth() {
  return new Date().toISOString().slice(0, 7);
}

function BudgetMonthPicker({
  filterParams,
  selectedMonth,
}: {
  filterParams: string;
  selectedMonth: string;
}) {
  const router = useRouter();
  const [yearState, setYearState] = useState({
    selectedMonth,
    year: Number(selectedMonth.slice(0, 4)),
  });
  const year =
    yearState.selectedMonth === selectedMonth
      ? yearState.year
      : Number(selectedMonth.slice(0, 4));
  const currentMonth = getCurrentMonth();
  const triggerLabel =
    selectedMonth === currentMonth ? "This Month" : formatMonthLabel(selectedMonth);

  function navigateToMonth(month: string) {
    const firstDay = `${month}-01`;
    const params = new URLSearchParams(filterParams);
    params.set("start", monthStartDate(firstDay));
    params.set("end", monthEndDate(firstDay));
    router.push(`/budgets?${params.toString()}`);
  }

  return (
    <Popover>
      <PopoverTrigger
        render={
          <Button
            aria-label={`Select budget month, currently ${triggerLabel}`}
            className="min-h-10 gap-2 rounded-full px-4"
            type="button"
            variant="outline"
          />
        }
      >
        {triggerLabel}
        <ChevronDown aria-hidden="true" className="size-4" />
      </PopoverTrigger>
      <PopoverContent align="end" className="w-80">
        <PopoverTitle>Select month</PopoverTitle>
        <div className="mt-3 flex items-center justify-between gap-3">
          <p className="text-sm font-medium">Year</p>
          <CustomSelect
            aria-label="Select budget year"
            className="h-9 min-h-9 w-28 rounded-lg"
            onValueChange={(value) => {
              setYearState({ selectedMonth, year: Number(value) });
            }}
            options={yearOptions}
            value={String(year)}
          />
        </div>
        <div
          aria-label={`Months in ${year}`}
          className="mt-3 grid grid-cols-3 gap-2"
          role="group"
        >
          {months.map(({ label, monthIndex }) => {
            const month = `${year}-${String(monthIndex + 1).padStart(2, "0")}`;
            const isSelected = month === selectedMonth;

            return (
              <Button
                aria-pressed={isSelected}
                className="min-h-10 w-full capitalize"
                key={month}
                onClick={() => navigateToMonth(month)}
                type="button"
                variant={isSelected ? "default" : "outline"}
              >
                {label}
              </Button>
            );
          })}
        </div>
        {selectedMonth !== currentMonth ? (
          <Button
            className="mt-3 w-full"
            onClick={() => navigateToMonth(currentMonth)}
            type="button"
            variant="ghost"
          >
            This Month
          </Button>
        ) : null}
      </PopoverContent>
    </Popover>
  );
}

export function BudgetOverview({
  filterParams,
  overview,
  selectedMonth,
}: {
  filterParams: string;
  overview: BudgetOverviewSummary;
  selectedMonth: string;
}) {
  return (
    <section
      aria-labelledby="budget-overview-heading"
      className="min-w-0"
    >
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <ChartNoAxesColumnIncreasing
            aria-hidden="true"
            className="size-6 text-primary"
          />
          <h2 className="text-lg font-semibold" id="budget-overview-heading">
            Budget Overview
          </h2>
        </div>
        <BudgetMonthPicker
          filterParams={filterParams}
          selectedMonth={selectedMonth}
        />
      </header>

      <div className="-mx-4 mt-5 flex snap-x snap-mandatory scroll-px-4 gap-3 overflow-x-auto px-4 pb-1 sm:mx-0 sm:grid sm:grid-cols-2 sm:gap-4 sm:overflow-visible sm:px-0 sm:pb-0 sm:scroll-px-0">
        <article className="min-w-[78%] shrink-0 snap-start rounded-2xl border border-border bg-surface p-5 sm:min-w-0">
          <div className="flex items-center justify-between gap-3">
            <p className="text-sm font-medium text-muted-foreground">Spent</p>
            <span className="grid size-8 place-items-center rounded-lg bg-destructive/10 text-expense">
              <ArrowUpRight aria-hidden="true" className="size-4" />
            </span>
          </div>
          <p className="mt-4 text-xl font-semibold tracking-tight tabular-nums text-foreground sm:text-2xl">
            {formatMoney(overview.spent, "IDR")}
          </p>
        </article>

        <article className="min-w-[78%] shrink-0 snap-start rounded-2xl border border-border bg-surface p-5 sm:min-w-0">
          <div className="flex items-center justify-between gap-3">
            <p className="text-sm font-medium text-muted-foreground">
              Remaining
            </p>
            <span className="grid size-8 place-items-center rounded-lg bg-primary-muted text-success">
              <PiggyBank aria-hidden="true" className="size-4" />
            </span>
          </div>
          <p className="mt-4 text-xl font-semibold tracking-tight tabular-nums text-foreground sm:text-2xl">
            {formatMoney(overview.remaining, "IDR")}
          </p>
        </article>
      </div>
    </section>
  );
}
