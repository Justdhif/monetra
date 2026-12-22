export function formatMoney(amount: string, currency: string) {
  const isNegative = amount.startsWith("-");
  const unsignedAmount = isNegative ? amount.slice(1) : amount;
  const [wholePart = "0", fractionPart = ""] = unsignedAmount.split(".");
  const normalizedWhole = wholePart.replace(/^0+(?=\d)/, "") || "0";
  const fraction = fractionPart.replace(/0+$/, "");
  const groupedWhole = new Intl.NumberFormat("en-US", {
    maximumFractionDigits: 0,
  }).format(BigInt(normalizedWhole));
  const currencySymbol =
    currency === "IDR"
      ? "Rp"
      : new Intl.NumberFormat("id-ID", {
          style: "currency",
          currency,
          maximumFractionDigits: 0,
        })
          .formatToParts(BigInt(0))
          .find((part) => part.type === "currency")?.value ?? currency;

  return `${currencySymbol} ${isNegative ? "-" : ""}${groupedWhole}${
    fraction ? `.${fraction}` : ""
  }`;
}

export function normalizeMoneyInput(amount: string): string {
  if (!amount || amount === "-") return amount;

  const isNegative = amount.startsWith("-");
  const unsignedAmount = isNegative ? amount.slice(1) : amount;
  const [whole = "0", fraction] = unsignedAmount.split(".");
  const normalizedWhole = whole.replace(/^0+(?=\d)/, "") || "0";
  const normalizedFraction = fraction?.replace(/0+$/, "");
  const isZero = normalizedWhole === "0" && !normalizedFraction;

  return `${isNegative && !isZero ? "-" : ""}${normalizedWhole}${
    normalizedFraction ? `.${normalizedFraction}` : ""
  }`;
}

export function formatMoneyInput(amount: string): string {
  const isNegative = amount.startsWith("-");
  const unsignedAmount = isNegative ? amount.slice(1) : amount;
  const [whole = "", fraction] = unsignedAmount.split(".");
  const groupedWhole = whole.replace(/\B(?=(\d{3})+(?!\d))/g, ",");

  return `${isNegative ? "-" : ""}${groupedWhole}${
    fraction === undefined ? "" : `.${fraction}`
  }`;
}

export function parseMoneyInput(value: string, allowNegative = false): string {
  const ungroupedValue = value.replace(/,/g, "");
  const isNegative = allowNegative && ungroupedValue.trimStart().startsWith("-");
  const unsignedValue = ungroupedValue.replace(/-/g, "");
  const decimalIndex = unsignedValue.indexOf(".");
  const wholeValue =
    decimalIndex === -1
      ? unsignedValue
      : unsignedValue.slice(0, decimalIndex);
  const wholeDigits = wholeValue.replace(/\D/g, "").replace(/^0+(?=\d)/, "");
  const fractionDigits =
    decimalIndex === -1
      ? undefined
      : unsignedValue.slice(decimalIndex + 1).replace(/\D/g, "");
  const whole = wholeDigits || (decimalIndex === -1 ? "" : "0");

  return `${isNegative ? "-" : ""}${whole}${
    fractionDigits === undefined ? "" : `.${fractionDigits}`
  }`;
}

export function divideMoneyByDays(amount: string, days: number): string {
  if (days <= 0) return "0";
  const isNegative = amount.startsWith("-");
  const unsigned = isNegative ? amount.slice(1) : amount;
  const [whole = "0", fraction = ""] = unsigned.split(".");
  const scaled = BigInt(`${whole}${fraction.padEnd(4, "0").slice(0, 4)}`);
  const perDay = scaled / BigInt(days);
  const wholePart = perDay / BigInt(10_000);
  const fracPart = (perDay % BigInt(10_000)).toString().padStart(4, "0");
  return `${isNegative && perDay > BigInt(0) ? "-" : ""}${wholePart}.${fracPart}`;
}

export function formatDate(date: Date) {
  return new Intl.DateTimeFormat("id-ID", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  }).format(date);
}
