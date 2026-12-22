"use client";

import { useState } from "react";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

const EMPTY_VALUE_SENTINEL = "__monetra_empty__";

export interface SelectOption {
  value: string;
  label: string;
  disabled?: boolean;
}

export function CustomSelect({
  name,
  options,
  value: controlledValue,
  defaultValue = "",
  onValueChange,
  placeholder = "Select an option",
  variant = "default",
  className,
  disabled,
  id,
  "aria-label": ariaLabel,
}: {
  name?: string;
  options: SelectOption[];
  value?: string;
  defaultValue?: string;
  onValueChange?: (value: string) => void;
  placeholder?: string;
  variant?: "default" | "inline";
  className?: string;
  disabled?: boolean;
  id?: string;
  "aria-label"?: string;
}) {
  const [uncontrolledValue, setUncontrolledValue] = useState(defaultValue);
  const currentValue =
    controlledValue !== undefined ? controlledValue : uncontrolledValue;

  const toInternal = (val: string) =>
    val === "" ? EMPTY_VALUE_SENTINEL : val;
  const fromInternal = (val: string | null) =>
    !val || val === EMPTY_VALUE_SENTINEL ? "" : val;

  const selectedOption = options.find((opt) => opt.value === currentValue);

  function handleValueChange(nextInternal: string | null) {
    const next = fromInternal(nextInternal);
    if (controlledValue === undefined) {
      setUncontrolledValue(next);
    }
    onValueChange?.(next);
  }

  return (
    <div className={cn("relative", variant === "inline" ? "w-auto" : "w-full")}>
      {name ? <Input name={name} type="hidden" value={currentValue} /> : null}
      <Select
        disabled={disabled}
        onValueChange={handleValueChange}
        value={toInternal(currentValue)}
      >
        <SelectTrigger
          aria-label={ariaLabel}
          className={cn(
            variant === "inline"
              ? "h-auto min-h-7 w-auto gap-1 rounded-md border-0 bg-transparent px-1.5 py-0.5 text-xs font-medium text-foreground shadow-none hover:bg-surface-hover focus-visible:ring-2 focus-visible:ring-ring dark:bg-transparent dark:hover:bg-surface-hover"
              : "min-h-11 w-full rounded-xl border border-input bg-background px-3 text-sm font-normal text-foreground shadow-none focus-visible:ring-2 focus-visible:ring-ring",
            className,
          )}
          id={id}
        >
          <SelectValue placeholder={placeholder}>
            {selectedOption?.label ?? placeholder}
          </SelectValue>
        </SelectTrigger>
        <SelectContent
          align={variant === "inline" ? "center" : "start"}
          className={variant === "inline" ? "min-w-20" : "min-w-(--anchor-width)"}
        >
          {options.map((option) => (
            <SelectItem
              disabled={option.disabled}
              key={toInternal(option.value)}
              value={toInternal(option.value)}
            >
              {option.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}
