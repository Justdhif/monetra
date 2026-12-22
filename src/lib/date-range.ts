function getDaysInMonth(year: number, month: number) {
  if (month === 2) {
    const isLeapYear = year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0);
    return isLeapYear ? 29 : 28;
  }
  return [4, 6, 9, 11].includes(month) ? 30 : 31;
}

function parseMonth(value: string) {
  const match = /^(\d{4})-(\d{2})-\d{2}$/.exec(value);
  if (!match) return undefined;
  const year = Number(match[1]);
  const month = Number(match[2]);
  if (month < 1 || month > 12) return undefined;
  return { year, month };
}

export function monthStartDate(value: string) {
  const month = parseMonth(value);
  if (!month) throw new Error("Invalid calendar month.");
  return `${String(month.year).padStart(4, "0")}-${String(month.month).padStart(2, "0")}-01`;
}

export function monthEndDate(value: string) {
  const month = parseMonth(value);
  if (!month) throw new Error("Invalid calendar month.");
  const day = getDaysInMonth(month.year, month.month);
  return `${String(month.year).padStart(4, "0")}-${String(month.month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}
