import { connection } from "next/server";
import { redirect } from "next/navigation";
import { z } from "zod";
import { BudgetsView } from "@/components/views/budgets/budgets-view";
import { requireCurrentUser } from "@/infrastructure/auth/require-current-user";
import {
  getBudgets,
  getCategories,
  getUserProfile,
} from "@/infrastructure/database/repositories/finance-repository";
import {
  getIdrBudgetsOverlappingMonth,
  summarizeBudgetOverview,
} from "@/lib/budget-overview";
import { monthEndDate, monthStartDate } from "@/lib/date-range";

function currentMonthRange(now: Date) {
  const start = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));
  const end = new Date(
    Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 1, 0),
  );
  return {
    periodStart: start.toISOString().slice(0, 10),
    periodEnd: end.toISOString().slice(0, 10),
  };
}

type SearchParams = {
  category?: string | string[];
  end?: string | string[];
  q?: string | string[];
  sort?: string | string[];
  start?: string | string[];
  status?: string | string[];
};

function firstValue(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] ?? "" : value ?? "";
}

const dateSchema = z.string().regex(/^\d{4}-\d{2}-\d{2}$/).refine((value) => {
  const date = new Date(`${value}T00:00:00.000Z`);
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value;
});

export default async function BudgetsPage({
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}) {
  await connection();
  const [user, params] = await Promise.all([
    requireCurrentUser(),
    searchParams,
  ]);
  const defaultRange = currentMonthRange(new Date());
  const startValue = firstValue(params.start);
  const endValue = firstValue(params.end);
  const startDateValue =
    startValue || endValue || defaultRange.periodStart;
  const endDateValue = endValue || startValue || defaultRange.periodEnd;
  const selectedStartResult = dateSchema.safeParse(startDateValue);
  const selectedEndResult = dateSchema.safeParse(endDateValue);
  if (
    !selectedStartResult.success ||
    !selectedEndResult.success ||
    startDateValue.slice(0, 7) !== endDateValue.slice(0, 7)
  ) {
    redirect("/budgets");
  }
  const selectedMonth = startDateValue.slice(0, 7);
  const selectedStartDate = monthStartDate(`${selectedMonth}-01`);
  const selectedEndDate = monthEndDate(`${selectedMonth}-01`);

  const queryResult = z.string().max(200).safeParse(firstValue(params.q));
  const categoryValue = firstValue(params.category) || "all";
  const categoryResult =
    categoryValue === "all" ? undefined : z.uuid().safeParse(categoryValue);
  const statusResult = z
    .enum(["all", "safe", "warning", "exceeded"])
    .safeParse(firstValue(params.status) || "all");
  const sortResult = z
    .enum(["newest", "oldest", "name_asc"])
    .safeParse(firstValue(params.sort) || "newest");
  if (
    !queryResult.success ||
    (categoryResult && !categoryResult.success) ||
    !statusResult.success ||
    !sortResult.success
  ) {
    redirect("/budgets");
  }

  const query = queryResult.data.trim();
  const categoryId = categoryResult?.success
    ? categoryResult.data
    : undefined;
  const status = statusResult.data === "all" ? undefined : statusResult.data;
  const sort = sortResult.data;
  const [budgets, categories, profile] = await Promise.all([
    getBudgets(user.id),
    getCategories(user.id),
    getUserProfile(user.id),
  ]);
  const overview = summarizeBudgetOverview(
    getIdrBudgetsOverlappingMonth(budgets, selectedStartDate, selectedEndDate),
  );
  const matchingBudgets = budgets
    .filter((budget) => {
      if (
        budget.periodStart > selectedEndDate ||
        budget.periodEnd < selectedStartDate
      ) {
        return false;
      }
      if (categoryId && budget.categoryId !== categoryId) return false;
      if (status && budget.status !== status) return false;
      if (!query) return true;

      const searchableText =
        `${budget.name} ${budget.categoryName ?? "transaction-specific"}`.toLocaleLowerCase();
      return searchableText.includes(query.toLocaleLowerCase());
    })
    .sort((left, right) => {
      if (sort === "name_asc") {
        return left.name.localeCompare(right.name);
      }

      const periodOrder = left.periodStart.localeCompare(right.periodStart);
      return sort === "newest" ? -periodOrder : periodOrder;
    });

  return (
    <BudgetsView
      budgets={matchingBudgets}
      categories={categories}
      categoryId={categoryId ?? ""}
      currency={profile?.defaultCurrency ?? "IDR"}
      hasBudgets={budgets.length > 0}
      overview={overview}
      periodEnd={selectedEndDate}
      periodStart={selectedStartDate}
      query={query}
      selectedMonth={selectedMonth}
      selectedEndDate={selectedEndDate}
      selectedStartDate={selectedStartDate}
      sort={sort}
      status={status ?? ""}
    />
  );
}
