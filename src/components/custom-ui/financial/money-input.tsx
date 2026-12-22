"use client";

import {
  type ChangeEvent,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import {
  formatMoneyInput,
  normalizeMoneyInput,
  parseMoneyInput,
} from "@/lib/format-money";
import { Input } from "@/components/ui/input";

function getDisplayCaretPosition(value: string, rawCharacterCount: number) {
  if (rawCharacterCount <= 0) return 0;

  let visibleCharacters = 0;
  for (let index = 0; index < value.length; index += 1) {
    if (value[index] !== ",") visibleCharacters += 1;
    if (visibleCharacters >= rawCharacterCount) return index + 1;
  }

  return value.length;
}

export function MoneyInput({
  id,
  name,
  defaultValue = "",
  className,
  placeholder = "0",
  required = false,
  allowNegative = false,
}: {
  id: string;
  name: string;
  defaultValue?: string;
  className: string;
  placeholder?: string;
  required?: boolean;
  allowNegative?: boolean;
}) {
  const initialValue = normalizeMoneyInput(defaultValue);
  const [rawValue, setRawValue] = useState(initialValue);
  const inputRef = useRef<HTMLInputElement>(null);
  const pendingCaretRef = useRef<number | null>(null);

  useEffect(() => {
    const form = inputRef.current?.form;
    if (!form) return;

    function resetValue() {
      pendingCaretRef.current = null;
      setRawValue(initialValue);
    }

    form.addEventListener("reset", resetValue);
    return () => form.removeEventListener("reset", resetValue);
  }, [initialValue]);

  useLayoutEffect(() => {
    const rawCharacterCount = pendingCaretRef.current;
    const input = inputRef.current;
    if (rawCharacterCount === null || !input) return;

    const caretPosition = getDisplayCaretPosition(
      formatMoneyInput(rawValue),
      rawCharacterCount,
    );
    input.setSelectionRange(caretPosition, caretPosition);
    pendingCaretRef.current = null;
  }, [rawValue]);

  function handleChange(event: ChangeEvent<HTMLInputElement>) {
    const input = event.currentTarget;
    const caretPosition = input.selectionStart ?? input.value.length;
    const nextRawValue = parseMoneyInput(input.value, allowNegative);
    const rawCharactersBeforeCaret = parseMoneyInput(
      input.value.slice(0, caretPosition),
      allowNegative,
    ).length;

    pendingCaretRef.current = rawCharactersBeforeCaret;
    setRawValue(nextRawValue);

    if (nextRawValue === rawValue) {
      const displayValue = formatMoneyInput(nextRawValue);
      const nextCaret = getDisplayCaretPosition(
        displayValue,
        rawCharactersBeforeCaret,
      );
      input.value = displayValue;
      input.setSelectionRange(nextCaret, nextCaret);
      pendingCaretRef.current = null;
    }
  }

  function handleBlur() {
    setRawValue(normalizeMoneyInput(rawValue));
  }

  return (
    <>
      <Input
        autoComplete="off"
        className={className}
        inputMode="decimal"
        id={id}
        onBlur={handleBlur}
        onChange={handleChange}
        placeholder={placeholder}
        ref={inputRef}
        required={required}
        type="text"
        value={formatMoneyInput(rawValue)}
      />
      <Input name={name} type="hidden" value={rawValue} />
    </>
  );
}
