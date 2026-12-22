import { z } from "zod";
import { connection } from "next/server";
import { requireCurrentUser } from "@/infrastructure/auth/require-current-user";
import { getTransactionsForExport } from "@/infrastructure/database/repositories/finance-repository";

const dateSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/)
  .refine((value) => {
    const date = new Date(`${value}T00:00:00.000Z`);
    return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value;
  });

function csvCell(value: string | null) {
  const normalized = (value ?? "").replace(/[\r\n]+/g, " ");
  const safeValue = /^[\t ]*[=+\-@]/.test(normalized)
    ? `'${normalized}`
    : normalized;
  return `"${safeValue.replace(/"/g, '""')}"`;
}

export async function GET(request: Request) {
  await connection();
  const user = await requireCurrentUser();
  const url = new URL(request.url);
  const startValue = url.searchParams.get("start");
  const endValue = url.searchParams.get("end");
  const typeValue = url.searchParams.get("type") ?? undefined;
  const accountIdValue = url.searchParams.get("account") ?? undefined;
  const categoryIdValue = url.searchParams.get("category") ?? undefined;
  const query = url.searchParams.get("q") ?? undefined;
  const sortValue = url.searchParams.get("sort") ?? "newest";
  const start = startValue ? dateSchema.safeParse(startValue) : undefined;
  const end = endValue ? dateSchema.safeParse(endValue) : undefined;
  const type = typeValue
    ? z.enum(["income", "expense", "transfer", "adjustment"]).safeParse(typeValue)
    : undefined;
  const accountId = accountIdValue
    ? z.uuid().safeParse(accountIdValue)
    : undefined;
  const categoryId = categoryIdValue
    ? z.uuid().safeParse(categoryIdValue)
    : undefined;
  const sort = z
    .enum(["newest", "oldest", "amount_desc", "amount_asc"])
    .safeParse(sortValue);

  if (
    (start && !start.success) ||
    (end && !end.success) ||
    (start?.success && end?.success && start.data > end.data) ||
    (type && !type.success) ||
    (accountId && !accountId.success) ||
    (categoryId && !categoryId.success) ||
    !sort.success ||
    (query && query.length > 200)
  ) {
    return Response.json(
      { error: "Provide valid transaction filters." },
      { status: 400, headers: { "Cache-Control": "no-store" } },
    );
  }

  const startDate = start?.success
    ? new Date(`${start.data}T00:00:00.000Z`)
    : undefined;
  const endDate = end?.success
    ? new Date(`${end.data}T00:00:00.000Z`)
    : undefined;
  if (endDate) endDate.setUTCDate(endDate.getUTCDate() + 1);
  const rows = await getTransactionsForExport(user.id, {
    start: startDate,
    end: endDate,
    type: type?.success ? type.data : undefined,
    accountId: accountId?.success ? accountId.data : undefined,
    categoryId: categoryId?.success ? categoryId.data : undefined,
    query,
    sort: sort.data,
  });
  const output = [
    ["Date", "Type", "Amount", "Currency", "Account", "Destination account", "Category", "Description"],
    ...rows.map((row) => [
      row.occurredAt.toISOString(),
      row.type,
      row.amount,
      row.currency,
      row.accountName,
      row.destinationAccountName ?? "",
      row.categoryName ?? "",
      row.description ?? "",
    ]),
  ]
    .map((row) => row.map(csvCell).join(","))
    .join("\r\n");

  return new Response(`\uFEFF${output}`, {
    headers: {
      "Cache-Control": "private, no-store",
      "Content-Disposition": `attachment; filename="monetra-transactions-${start?.success ? start.data : "all"}-to-${end?.success ? end.data : "all"}.csv"`,
      "Content-Type": "text/csv; charset=utf-8",
    },
  });
}
