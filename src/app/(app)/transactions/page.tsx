import { connection } from "next/server";
import { redirect } from "next/navigation";
import { z } from "zod";
import { TransactionsView } from "@/components/views/transactions/transactions-view";
import { requireCurrentUser } from "@/infrastructure/auth/require-current-user";
import {
  getAccounts,
  getBudgets,
  getAttachmentsForTransactions,
  getCategories,
  getTransactionCount,
  getTransactions,
} from "@/infrastructure/database/repositories/finance-repository";

type SearchParams = {
  date?: string | string[];
  page?: string | string[];
  q?: string | string[];
  type?: string | string[];
  account?: string | string[];
  category?: string | string[];
  sort?: string | string[];
};

const dateSchema = z.string().regex(/^\d{4}-\d{2}-\d{2}$/).refine((value) => {
  const date = new Date(`${value}T00:00:00.000Z`);
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value;
});

function firstValue(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] ?? "" : value ?? "";
}

export default async function TransactionsPage({
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}) {
  await connection();
  const [user, params] = await Promise.all([
    requireCurrentUser(),
    searchParams,
  ]);
  const selectedDateResult = dateSchema.safeParse(
    firstValue(params.date) || new Date().toISOString().slice(0, 10),
  );
  if (!selectedDateResult.success) redirect("/transactions");
  const selectedDate = selectedDateResult.data;
  const queryResult = z.string().max(200).safeParse(firstValue(params.q));
  const typeResult = z
    .enum(["all", "income", "expense", "transfer", "adjustment"])
    .safeParse(firstValue(params.type) || "all");
  const accountValue = firstValue(params.account) || "all";
  const categoryValue = firstValue(params.category) || "all";
  const accountResult =
    accountValue === "all" ? undefined : z.uuid().safeParse(accountValue);
  const categoryResult =
    categoryValue === "all" ? undefined : z.uuid().safeParse(categoryValue);
  const sortResult = z
    .enum(["newest", "oldest", "amount_desc", "amount_asc"])
    .safeParse(firstValue(params.sort) || "newest");
  if (
    !queryResult.success ||
    !typeResult.success ||
    (accountResult && !accountResult.success) ||
    (categoryResult && !categoryResult.success) ||
    !sortResult.success
  ) {
    redirect("/transactions");
  }
  const pageResult = z.coerce.number().int().positive().max(100_000).safeParse(
    firstValue(params.page) || "1",
  );
  if (!pageResult.success) redirect("/transactions");
  const page = pageResult.data;
  const startDate = new Date(`${selectedDate}T00:00:00.000Z`);
  const endDate = new Date(startDate);
  endDate.setUTCDate(endDate.getUTCDate() + 1);
  const query = queryResult.data;
  const type = typeResult.data === "all" ? undefined : typeResult.data;
  const accountId = accountResult?.success ? accountResult.data : undefined;
  const categoryId = categoryResult?.success
    ? categoryResult.data
    : undefined;
  const sort = sortResult.data;
  const filters = {
    query,
    type,
    start: startDate,
    end: endDate,
    accountId,
    categoryId,
  };
  const [accounts, categories, budgets, transactions, total] = await Promise.all([
    getAccounts(user.id),
    getCategories(user.id),
    getBudgets(user.id),
    getTransactions(user.id, { ...filters, page, sort }),
    getTransactionCount(user.id, filters),
  ]);

  const attachments = await getAttachmentsForTransactions(
    user.id,
    transactions.map((transaction) => transaction.id),
  );
  const attachmentsByTransaction: Record<string, typeof attachments> = {};
  for (const attachment of attachments) {
    attachmentsByTransaction[attachment.transactionId] ??= [];
    attachmentsByTransaction[attachment.transactionId].push(attachment);
  }

  return (
    <TransactionsView
      accounts={accounts}
      budgets={budgets}
      attachmentsByTransaction={attachmentsByTransaction}
      categories={categories}
      accountId={accountId ?? ""}
      categoryId={categoryId ?? ""}
      page={page}
      query={query}
      selectedDate={selectedDate}
      sort={sort}
      transactions={transactions}
      total={total}
      type={type ?? ""}
    />
  );
}
