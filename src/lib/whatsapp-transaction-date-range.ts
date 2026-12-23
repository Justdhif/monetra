import type { WhatsAppTransactionListScope } from "@/lib/whatsapp-command";

function addCalendarDays(date: string, days: number) {
  const [year, month, day] = date.split("-").map(Number);
  return new Date(Date.UTC(year, month - 1, day + days))
    .toISOString()
    .slice(0, 10);
}

function getZonedMidnight(date: string, timezone: string) {
  const [year, month, day] = date.split("-").map(Number);
  const target = Date.UTC(year, month - 1, day);
  let timestamp = target;
  const formatter = new Intl.DateTimeFormat("en-US", {
    timeZone: timezone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23",
  });

  for (let attempt = 0; attempt < 3; attempt += 1) {
    const parts = Object.fromEntries(
      formatter
        .formatToParts(new Date(timestamp))
        .map((part) => [part.type, part.value]),
    );
    const represented = Date.UTC(
      Number(parts.year),
      Number(parts.month) - 1,
      Number(parts.day),
      Number(parts.hour),
      Number(parts.minute),
      Number(parts.second),
    );
    const correction = target - represented;
    timestamp += correction;
    if (correction === 0) break;
  }

  return new Date(timestamp);
}

function formatLocalDate(date: string) {
  return new Intl.DateTimeFormat("id-ID", {
    dateStyle: "long",
    timeZone: "UTC",
  }).format(new Date(`${date}T00:00:00.000Z`));
}

export function getWhatsAppTransactionListRange(
  scope: Exclude<WhatsAppTransactionListScope, "all">,
  timezone: string,
  today: string,
) {
  if (scope === "today") {
    return {
      start: getZonedMidnight(today, timezone),
      end: getZonedMidnight(addCalendarDays(today, 1), timezone),
      label: `hari ini (${formatLocalDate(today)})`,
    };
  }
  if (scope === "yesterday") {
    const yesterday = addCalendarDays(today, -1);
    return {
      start: getZonedMidnight(yesterday, timezone),
      end: getZonedMidnight(today, timezone),
      label: `kemarin (${formatLocalDate(yesterday)})`,
    };
  }

  const monthStart = `${today.slice(0, 7)}-01`;
  const [year, month] = monthStart.split("-").map(Number);
  const nextMonthStart = new Date(Date.UTC(year, month, 1))
    .toISOString()
    .slice(0, 10);
  return {
    start: getZonedMidnight(monthStart, timezone),
    end: getZonedMidnight(nextMonthStart, timezone),
    label: `bulan ${today.slice(0, 7)}`,
  };
}
