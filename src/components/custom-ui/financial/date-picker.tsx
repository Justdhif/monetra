"use client";

import { CalendarIcon, X } from "lucide-react";
import { useState } from "react";
import { CalendarDropdown } from "@/components/custom-ui/financial/calendar-dropdown";
import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import { Input } from "@/components/ui/input";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { cn } from "@/lib/utils";

function parseIsoDate(value: string): Date | undefined {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return undefined;
  const [year, month, day] = value.split("-").map(Number);
  const date = new Date(year, month - 1, day);
  return Number.isFinite(date.getTime()) ? date : undefined;
}

function formatIsoDate(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function formatDisplayDate(value: string): string {
  const date = parseIsoDate(value);
  if (!date) return "";
  return new Intl.DateTimeFormat("en-US", {
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(date);
}

export function DatePicker({
  name,
  value: controlledValue,
  defaultValue = "",
  onChange,
  placeholder = "Pick a date",
  clearable = false,
  minDate,
  maxDate,
  className,
  id,
  "aria-label": ariaLabel,
}: {
  name?: string;
  value?: string;
  defaultValue?: string;
  onChange?: (value: string) => void;
  placeholder?: string;
  clearable?: boolean;
  minDate?: Date;
  maxDate?: Date;
  className?: string;
  id?: string;
  "aria-label"?: string;
}) {
  const [open, setOpen] = useState(false);
  const [uncontrolledValue, setUncontrolledValue] = useState(defaultValue);
  const currentValue =
    controlledValue !== undefined ? controlledValue : uncontrolledValue;
  const selectedDate = parseIsoDate(currentValue);

  const now = new Date();
  const startMonth = minDate
    ? new Date(minDate.getFullYear(), minDate.getMonth(), 1)
    : new Date(now.getFullYear() - 10, 0, 1);
  const endMonth = maxDate
    ? new Date(maxDate.getFullYear(), maxDate.getMonth(), 1)
    : new Date(now.getFullYear() + 2, 11, 1);

  const disabledMatchers = [
    ...(minDate ? [{ before: minDate }] : []),
    ...(maxDate ? [{ after: maxDate }] : []),
  ];

  function updateValue(next: string) {
    if (controlledValue === undefined) {
      setUncontrolledValue(next);
    }
    onChange?.(next);
  }

  return (
    <div className="relative w-full">
      {name ? <Input name={name} type="hidden" value={currentValue} /> : null}
      <Popover onOpenChange={setOpen} open={open}>
        <PopoverTrigger
          render={
            <Button
              aria-label={ariaLabel}
              className={cn(
                "min-h-11 w-full justify-between rounded-xl border border-input bg-background px-3 text-left text-sm font-normal text-foreground shadow-none hover:bg-surface-hover",
                !currentValue && "text-muted-foreground",
                className,
              )}
              id={id}
              type="button"
              variant="outline"
            />
          }
        >
          <span className="flex items-center gap-2 truncate">
            <CalendarIcon
              aria-hidden="true"
              className="size-4 shrink-0 text-muted-foreground"
            />
            <span className="truncate">
              {currentValue ? formatDisplayDate(currentValue) : placeholder}
            </span>
          </span>
          {clearable && currentValue ? (
            <span
              aria-label="Clear date"
              className="ml-2 inline-flex size-5 shrink-0 items-center justify-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground"
              onClick={(event) => {
                event.stopPropagation();
                updateValue("");
              }}
              onKeyDown={(event) => {
                if (event.key === "Enter" || event.key === " ") {
                  event.preventDefault();
                  event.stopPropagation();
                  updateValue("");
                }
              }}
              role="button"
              tabIndex={0}
            >
              <X aria-hidden="true" className="size-3.5" />
            </span>
          ) : null}
        </PopoverTrigger>
        <PopoverContent align="start" className="w-auto p-0">
          <Calendar
            captionLayout="dropdown"
            components={{ Dropdown: CalendarDropdown }}
            defaultMonth={selectedDate}
            disabled={disabledMatchers.length ? disabledMatchers : undefined}
            endMonth={endMonth}
            mode="single"
            onSelect={(date) => {
              if (date) {
                updateValue(formatIsoDate(date));
                setOpen(false);
              }
            }}
            selected={selectedDate}
            startMonth={startMonth}
          />
        </PopoverContent>
      </Popover>
    </div>
  );
}
