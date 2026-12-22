import { connection } from "next/server";
import { DashboardView } from "@/components/views/dashboard/dashboard-view";
import { requireCurrentUser } from "@/infrastructure/auth/require-current-user";
import {
  getBudgets,
  getCategories,
  getCategorySpending,
  getDashboardData,
  getAttachmentsForTransactions,
  getUserProfile,
} from "@/infrastructure/database/repositories/finance-repository";

export default async function AppPage() {
  await connection();
  const user = await requireCurrentUser();
  const now = new Date();
  const monthStart = new Date(
    Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1),
  );
  const nextMonthStart = new Date(
    Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 1, 1),
  );
  const currentMonthLabel = new Intl.DateTimeFormat("en-US", {
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  }).format(now);

  const monthKeys = Array.from({ length: 6 }, (_, index) => {
    const date = new Date(
      Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - (5 - index), 1),
    );
    return date.toISOString().slice(0, 7);
  });

  const [data, budgets, spending, categories, profile] = await Promise.all([
    getDashboardData(user.id, now),
    getBudgets(user.id),
    getCategorySpending(user.id, monthStart, nextMonthStart),
    getCategories(user.id),
    getUserProfile(user.id),
  ]);
  const attachments = await getAttachmentsForTransactions(
    user.id,
    data.recentTransactions.map((transaction) => transaction.id),
  );
  const attachmentsByTransaction: Record<string, typeof attachments> = {};
  for (const attachment of attachments) {
    attachmentsByTransaction[attachment.transactionId] ??= [];
    attachmentsByTransaction[attachment.transactionId].push(attachment);
  }

  return (
    <DashboardView
      budgets={budgets}
      attachmentsByTransaction={attachmentsByTransaction}
      categories={categories}
      currentMonthIndex={now.getUTCMonth()}
      currentMonthLabel={currentMonthLabel}
      currentYear={now.getUTCFullYear()}
      data={data}
      defaultCurrency={profile?.defaultCurrency ?? "IDR"}
      monthKeys={monthKeys}
      spending={spending}
    />
  );
}
