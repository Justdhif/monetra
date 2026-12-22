import Link from "next/link";
import { FinanceEmptyState } from "@/components/custom-ui/feedback/finance-empty-state";
import { ChartNoAxesCombined, Download } from "lucide-react";
import { MobilePageHeaderPortal } from "@/components/custom-ui/app-shell/mobile-page-header-portal";
import { formatMoney } from "@/lib/format-money";
import { requireCurrentUser } from "@/infrastructure/auth/require-current-user";
import { getReportTotals } from "@/infrastructure/database/repositories/finance-repository";

function getMonthRange(now: Date) {
  const start = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));
  const end = new Date(
    Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 1, 1),
  );
  return {
    start: start.toISOString().slice(0, 10),
    end: new Date(end.getTime() - 86_400_000).toISOString().slice(0, 10),
    startDate: start,
    endDate: end,
  };
}

export default async function ReportsPage() {
  await connection();
  const user = await requireCurrentUser();
  const range = getMonthRange(new Date());
  const totals = await getReportTotals(user.id, range.startDate, range.endDate);

  return (
    <main className="mx-auto w-full max-w-5xl px-4 pb-24 pt-4 sm:px-7 lg:px-10 lg:pb-10 lg:pt-10">
      <MobilePageHeaderPortal
        action={
          <Link
            aria-label="Export transactions as CSV"
            className="inline-flex size-10 items-center justify-center rounded-xl bg-primary text-primary-foreground hover:bg-primary-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
            href={`/reports/export?start=${range.start}&end=${range.end}`}
          >
            <Download aria-hidden="true" className="size-4" />
          </Link>
        }
        description="A clear view of your activity"
        icon="reports"
        title="Monthly report"
      />
      <header className="hidden lg:block">
        <p className="text-sm text-muted-foreground">A clear view of your activity</p>
        <h1 className="mt-1 text-2xl font-semibold tracking-tight sm:text-3xl">
          Monthly report
        </h1>
      </header>
      <p className="mt-0 text-sm text-muted-foreground lg:mt-3">
        {range.start} through {range.end}. Transfers are excluded from income and expenses.
      </p>
      {totals.length ? (
        <ul className="mt-6 grid gap-4 sm:grid-cols-2">
          {totals.map((total) => (
            <li
              className="rounded-2xl border border-border bg-surface p-5"
              key={total.currency}
            >
              <h2 className="font-semibold">{total.currency}</h2>
              <p className="mt-4 flex justify-between text-sm">
                Income <span className="font-medium tabular-nums">{formatMoney(total.income, total.currency)}</span>
              </p>
              <p className="mt-2 flex justify-between text-sm">
                Expenses <span className="font-medium tabular-nums">{formatMoney(total.expenses, total.currency)}</span>
              </p>
              <p className="mt-3 flex justify-between border-t border-border pt-3 text-sm font-medium">
                Net cash flow <span className="font-semibold tabular-nums">{formatMoney(total.net, total.currency)}</span>
              </p>
            </li>
          ))}
        </ul>
      ) : (
        <FinanceEmptyState
          className="mt-6"
          description="Your monthly report will appear here after you record income or expenses."
          icon={ChartNoAxesCombined}
          title="No financial activity this month"
        />
      )}
      <Link
        className="mt-6 hidden min-h-11 items-center rounded-xl bg-primary px-4 text-sm font-medium text-primary-foreground hover:bg-primary-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring lg:inline-flex"
        href={`/reports/export?start=${range.start}&end=${range.end}`}
      >
        Export transactions as CSV
      </Link>
    </main>
  );
}
import { connection } from "next/server";
