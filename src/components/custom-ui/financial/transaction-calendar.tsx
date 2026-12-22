"use client";

import { ChevronDown, ChevronLeft, ChevronRight, ChevronUp } from "lucide-react";
import { useCallback, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import type {
  NextMonthButtonProps,
  PreviousMonthButtonProps,
  WeekProps,
} from "react-day-picker";
import { CalendarDropdown } from "@/components/custom-ui/financial/calendar-dropdown";
import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";

function parseIsoDate(value: string) {
  const [year, month, day] = value.split("-").map(Number);
  return new Date(year, month - 1, day);
}

function formatIsoDate(date: Date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function startOfMonth(date: Date) {
  return new Date(date.getFullYear(), date.getMonth(), 1);
}

export function TransactionCalendar({
  selectedDate,
  filterParams,
}: {
  selectedDate: string;
  filterParams: string;
}) {
  const router = useRouter();
  const selected = parseIsoDate(selectedDate);
  const [isExpanded, setIsExpanded] = useState(true);
  const [monthState, setMonthState] = useState(() => ({
    selectedDate,
    month: startOfMonth(selected),
  }));
  const month =
    monthState.selectedDate === selectedDate
      ? monthState.month
      : startOfMonth(selected);

  const navigateToDate = useCallback((date: Date) => {
    const params = new URLSearchParams(filterParams);
    params.set("date", formatIsoDate(date));
    params.delete("page");
    router.push(`/transactions?${params.toString()}`);
  }, [filterParams, router]);

  const navigateByWeek = useCallback((offset: number) => {
    const date = parseIsoDate(selectedDate);
    date.setDate(date.getDate() + offset * 7);
    navigateToDate(date);
  }, [navigateToDate, selectedDate]);

  const canNavigateByWeek = useCallback((offset: number) => {
    const date = parseIsoDate(selectedDate);
    date.setDate(date.getDate() + offset * 7);
    return date.getFullYear() >= 1900 && date.getFullYear() <= 2100;
  }, [selectedDate]);

  const WeekRow = useCallback(({ week, ...props }: WeekProps) => {
    const isSelectedWeek = week.days.some(
      (day) => formatIsoDate(day.date) === selectedDate,
    );
    return <tr {...props} hidden={!isExpanded && !isSelectedWeek} />;
  }, [isExpanded, selectedDate]);

  const PreviousWeekButton = useCallback((props: PreviousMonthButtonProps) => {
    const canNavigate = canNavigateByWeek(-1);
    return (
      <Button
        {...props}
        aria-disabled={!canNavigate}
        aria-label="Previous week"
        onClick={() => {
          if (canNavigate) navigateByWeek(-1);
        }}
        tabIndex={canNavigate ? 0 : -1}
        variant="ghost"
      >
        <ChevronLeft aria-hidden="true" />
      </Button>
    );
  }, [canNavigateByWeek, navigateByWeek]);

  const NextWeekButton = useCallback((props: NextMonthButtonProps) => {
    const canNavigate = canNavigateByWeek(1);
    return (
      <Button
        {...props}
        aria-disabled={!canNavigate}
        aria-label="Next week"
        onClick={() => {
          if (canNavigate) navigateByWeek(1);
        }}
        tabIndex={canNavigate ? 0 : -1}
        variant="ghost"
      >
        <ChevronRight aria-hidden="true" />
      </Button>
    );
  }, [canNavigateByWeek, navigateByWeek]);

  const components = useMemo(() => ({
    Dropdown: CalendarDropdown,
    Week: WeekRow,
    ...(!isExpanded
      ? {
          PreviousMonthButton: PreviousWeekButton,
          NextMonthButton: NextWeekButton,
        }
      : {}),
  }), [isExpanded, NextWeekButton, PreviousWeekButton, WeekRow]);

  function handleMonthChange(nextMonth: Date) {
    if (isExpanded) {
      setMonthState({ selectedDate, month: nextMonth });
      return;
    }

    const lastDayOfMonth = new Date(
      nextMonth.getFullYear(),
      nextMonth.getMonth() + 1,
      0,
    ).getDate();
    navigateToDate(
      new Date(
        nextMonth.getFullYear(),
        nextMonth.getMonth(),
        Math.min(selected.getDate(), lastDayOfMonth),
      ),
    );
  }

  function toggleExpanded() {
    if (isExpanded) {
      setMonthState({ selectedDate, month: startOfMonth(selected) });
      setIsExpanded(false);
    } else {
      setIsExpanded(true);
    }
  }

  return (
    <div
      aria-label="Select transaction date"
      className="w-full"
      role="group"
    >
      <div className="mb-2 flex items-center justify-between">
        <p className="text-sm font-medium">Calendar</p>
        <Button
          aria-expanded={isExpanded}
          aria-label={
            isExpanded ? "Collapse calendar to week view" : "Expand calendar to month view"
          }
          onClick={toggleExpanded}
          className="bg-transparent hover:bg-transparent aria-expanded:bg-transparent dark:hover:bg-transparent"
          size="icon"
          type="button"
          variant="ghost"
        >
          {isExpanded ? (
            <ChevronUp aria-hidden="true" />
          ) : (
            <ChevronDown aria-hidden="true" />
          )}
        </Button>
      </div>
      <Calendar
        captionLayout="dropdown"
        className="w-full bg-transparent [--cell-size:--spacing(10)]"
        classNames={{
          root: "rdp-root w-full",
          months:
            "rdp-months relative flex w-full flex-col gap-4 md:flex-row",
          month: "rdp-month flex w-full flex-col gap-4",
        }}
        components={components}
        endMonth={new Date(2100, 11, 1)}
        mode="single"
        month={month}
        onMonthChange={handleMonthChange}
        onSelect={(date) => {
          if (date) navigateToDate(date);
        }}
        selected={selected}
        startMonth={new Date(1900, 0, 1)}
      />
    </div>
  );
}
