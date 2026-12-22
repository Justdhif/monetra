import { redirect } from "next/navigation";
import { z } from "zod";
import { InsightsView } from "@/components/views/insights/insights-view";
import { requireCurrentUser } from "@/infrastructure/auth/require-current-user";
import {
  getCashFlowTrend,
  getCategoryIncome,
  getCategorySpending,
  getReportTotals,
} from "@/infrastructure/database/repositories/finance-repository";

const dateSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/)
  .refine((value) => {
    const date = new Date(`${value}T00:00:00.000Z`);
    return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value;
  });

type SearchParams = {
  start?: string | string[];
  end?: string | string[];
  granularity?: string | string[];
};

function firstValue(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] : value;
}

function defaultRange(now: Date) {
  const start = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));
  const end = new Date(
    Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 1, 0),
  );
  return {
    start: start.toISOString().slice(0, 10),
    end: end.toISOString().slice(0, 10),
  };
}

export default async function InsightsPage({
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}) {
  await connection();
  const [user, params] = await Promise.all([
    requireCurrentUser(),
    searchParams,
  ]);
  const startValue = firstValue(params.start);
  const endValue = firstValue(params.end);
  const granularityResult = z
    .enum(["day", "week", "month"])
    .safeParse(firstValue(params.granularity) || "week");
  if (!granularityResult.success) redirect("/insights");
  const granularity = granularityResult.data;
  const defaults = defaultRange(new Date());
  const start = startValue ? dateSchema.safeParse(startValue) : null;
  const end = endValue ? dateSchema.safeParse(endValue) : null;

  if (
    (start && !start.success) ||
    (end && !end.success) ||
    (startValue && !endValue) ||
    (endValue && !startValue)
  ) {
    redirect("/insights");
  }

  const dateRange = {
    start: start?.success ? start.data : defaults.start,
    end: end?.success ? end.data : defaults.end,
  };
  if (dateRange.start > dateRange.end) redirect("/insights");

  const startDate = new Date(`${dateRange.start}T00:00:00.000Z`);
  const endDate = new Date(`${dateRange.end}T00:00:00.000Z`);
  endDate.setUTCDate(endDate.getUTCDate() + 1);
  const dayCount = Math.max(
    1,
    Math.round((endDate.getTime() - startDate.getTime()) / 86_400_000),
  );
  const prevEndDate = new Date(startDate.getTime());
  const prevStartDate = new Date(startDate.getTime());
  prevStartDate.setUTCDate(prevStartDate.getUTCDate() - dayCount);

  const [totals, previousTotals, spending, incomeBreakdown, trend] =
    await Promise.all([
      getReportTotals(user.id, startDate, endDate),
      getReportTotals(user.id, prevStartDate, prevEndDate),
      getCategorySpending(user.id, startDate, endDate),
      getCategoryIncome(user.id, startDate, endDate),
      getCashFlowTrend(
        user.id,
        startDate,
        endDate,
        granularity,
      ),
    ]);

  return (
    <InsightsView
      dayCount={dayCount}
      end={dateRange.end}
      granularity={granularity}
      incomeBreakdown={incomeBreakdown}
      previousTotals={previousTotals}
      spending={spending}
      start={dateRange.start}
      trend={trend}
      totals={totals}
    />
  );
}
import { connection } from "next/server";
