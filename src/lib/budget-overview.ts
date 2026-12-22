const MONEY_SCALE = BigInt(10_000);

type BudgetAmount = {
  amount: string;
  used: string;
};

type DatedBudgetAmount = BudgetAmount & {
  currency: string;
  periodStart: string;
  periodEnd: string;
};

export type BudgetOverviewSummary = {
  spent: string;
  remaining: string;
};

function toScaledMoney(value: string) {
  const match = /^(-?)(\d+)(?:\.(\d{1,4}))?$/.exec(value);
  if (!match) throw new Error("Invalid monetary value in budget overview.");

  const sign = match[1] === "-" ? BigInt(-1) : BigInt(1);
  const whole = BigInt(match[2]);
  const fraction = BigInt((match[3] ?? "").padEnd(4, "0"));
  return sign * (whole * MONEY_SCALE + fraction);
}

function fromScaledMoney(value: bigint) {
  const negative = value < BigInt(0);
  const absolute = negative ? -value : value;
  const whole = absolute / MONEY_SCALE;
  const fraction = String(absolute % MONEY_SCALE).padStart(4, "0");
  return `${negative ? "-" : ""}${whole}.${fraction}`;
}

export function getIdrBudgetsOverlappingMonth<T extends DatedBudgetAmount>(
  budgets: T[],
  monthStart: string,
  monthEnd: string,
) {
  return budgets.filter(
    (budget) =>
      budget.currency === "IDR" &&
      budget.periodStart <= monthEnd &&
      budget.periodEnd >= monthStart,
  );
}

export function summarizeBudgetOverview(
  budgets: BudgetAmount[],
): BudgetOverviewSummary {
  const limit = budgets.reduce(
    (total, budget) => total + toScaledMoney(budget.amount),
    BigInt(0),
  );
  const spent = budgets.reduce(
    (total, budget) => total + toScaledMoney(budget.used),
    BigInt(0),
  );
  const remaining = limit > spent ? limit - spent : BigInt(0);
  return {
    spent: fromScaledMoney(spent),
    remaining: fromScaledMoney(remaining),
  };
}
