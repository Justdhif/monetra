"use client";

import type { ChangeEvent } from "react";
import type { DropdownProps } from "react-day-picker";
import { CustomSelect } from "@/components/custom-ui/financial/custom-select";

export function CalendarDropdown({
  options,
  value,
  onChange,
  disabled,
  "aria-label": ariaLabel,
}: DropdownProps) {
  const selectOptions = (options ?? []).map((option) => ({
    value: String(option.value),
    label: option.label,
    disabled: option.disabled,
  }));

  return (
    <CustomSelect
      aria-label={ariaLabel}
      className="h-8 min-h-8 rounded-lg px-2 text-xs font-medium"
      disabled={disabled}
      onValueChange={(nextValue) => {
        onChange?.({
          target: { value: nextValue },
        } as ChangeEvent<HTMLSelectElement>);
      }}
      options={selectOptions}
      value={value !== undefined ? String(value) : undefined}
    />
  );
}
