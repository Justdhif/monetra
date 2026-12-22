import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  divideMoneyByDays,
  formatMoney,
  formatMoneyInput,
  normalizeMoneyInput,
  parseMoneyInput,
} from "../format-money.ts";
import {
  accountSchema,
  budgetSchema,
  transactionSchema,
} from "../validators/finance-schemas.ts";
import {
  monthEndDate,
  monthStartDate,
} from "../date-range.ts";
import {
  getIdrBudgetsOverlappingMonth,
  summarizeBudgetOverview,
} from "../budget-overview.ts";

describe("formatMoney and decimal-safe division", () => {
  it("formats IDR amounts without trailing decimal zeros", () => {
    assert.equal(formatMoney("1500000.0000", "IDR"), "Rp 1,500,000");
    assert.equal(formatMoney("-25000.5000", "IDR"), "Rp -25,000.5");
    assert.equal(formatMoney("1500.1000", "IDR"), "Rp 1,500.1");
  });

  it("removes insignificant decimal zeros from editable amount values", () => {
    assert.equal(normalizeMoneyInput("20000.0000"), "20000");
    assert.equal(normalizeMoneyInput("20000.5000"), "20000.5");
    assert.equal(normalizeMoneyInput("0.0001"), "0.0001");
  });

  it("formats and parses grouped money input without floating-point conversion", () => {
    assert.equal(formatMoneyInput("1500.100"), "1,500.100");
    assert.equal(parseMoneyInput("1,500.100"), "1500.100");
    assert.equal(parseMoneyInput("-1,500.1", true), "-1500.1");
    assert.equal(parseMoneyInput(".25"), "0.25");
  });

  it("divides amounts by day count without floating-point drift", () => {
    assert.equal(divideMoneyByDays("300000.0000", 30), "10000.0000");
    assert.equal(divideMoneyByDays("100.0000", 3), "33.3333");
    assert.equal(divideMoneyByDays("500.0000", 0), "0");
  });
});

describe("finance validation schemas", () => {
  const accountA = "11111111-1111-4111-8111-111111111111";
  const accountB = "22222222-2222-4222-8222-222222222222";
  const categoryA = "33333333-3333-4333-8333-333333333333";

  it("validates account creation input", () => {
    const valid = accountSchema.safeParse({
      name: "Main Bank",
      type: "bank",
      initialBalance: "500000",
      currency: "idr",
    });

    assert.equal(valid.success, true);
    if (valid.success) {
      assert.equal(valid.data.currency, "IDR");
    }
  });

  it("rejects transfers between identical accounts", () => {
    const sameAccount = transactionSchema.safeParse({
      type: "transfer",
      amount: "100000",
      accountId: accountA,
      destinationAccountId: accountA,
      occurredAt: "2026-12-18",
    });
    assert.equal(sameAccount.success, false);
  });

  it("accepts valid transfers without category", () => {
    const validTransfer = transactionSchema.safeParse({
      type: "transfer",
      amount: "250000",
      accountId: accountA,
      destinationAccountId: accountB,
      occurredAt: "2026-12-18",
    });
    assert.equal(validTransfer.success, true);
  });

  it("requires category for income and expense transactions", () => {
    const missingCategory = transactionSchema.safeParse({
      type: "expense",
      amount: "50000",
      accountId: accountA,
      occurredAt: "2026-12-18",
    });
    assert.equal(missingCategory.success, false);

    const withCategory = transactionSchema.safeParse({
      type: "expense",
      amount: "50000",
      accountId: accountA,
      categoryId: categoryA,
      occurredAt: "2026-12-18",
    });
    assert.equal(withCategory.success, true);
  });

  it("requires adjustment direction for adjustments", () => {
    const missingDirection = transactionSchema.safeParse({
      type: "adjustment",
      amount: "10000",
      accountId: accountA,
      occurredAt: "2026-12-18",
    });
    assert.equal(missingDirection.success, false);
  });

  it("validates budget period ordering", () => {
    const invalidPeriod = budgetSchema.safeParse({
      categoryId: categoryA,
      name: "Food",
      amount: "1000000",
      currency: "IDR",
      periodStart: "2026-12-31",
      periodEnd: "2026-12-01",
    });
    assert.equal(invalidPeriod.success, false);
  });

  it("enforces at most 3 months ahead for budget periods", () => {
    const now = new Date();
    const start = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1))
      .toISOString()
      .slice(0, 10);
    const validEnd = new Date(
      Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 3, 0),
    )
      .toISOString()
      .slice(0, 10);
    const tooFarEnd = new Date(
      Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 5, 0),
    )
      .toISOString()
      .slice(0, 10);

    const valid = budgetSchema.safeParse({
      categoryId: categoryA,
      name: "Quarterly Food",
      amount: "3000000",
      currency: "IDR",
      periodStart: start,
      periodEnd: validEnd,
    });
    assert.equal(valid.success, true);

    const invalid = budgetSchema.safeParse({
      categoryId: categoryA,
      name: "Too Far Food",
      amount: "3000000",
      currency: "IDR",
      periodStart: start,
      periodEnd: tooFarEnd,
    });
    assert.equal(invalid.success, false);
  });
});

describe("budget month selection", () => {
  it("normalizes selected months to their first and last calendar days", () => {
    assert.equal(monthStartDate("2026-02-17"), "2026-02-01");
    assert.equal(monthEndDate("2026-02-17"), "2026-02-28");
    assert.equal(monthEndDate("2024-02-17"), "2024-02-29");
  });
});

describe("budget overview totals", () => {
  it("includes IDR budgets whose periods overlap the selected month", () => {
    const monthlyBudgets = getIdrBudgetsOverlappingMonth(
      [
        {
          amount: "1000",
          used: "400",
          currency: "IDR",
          periodStart: "2026-12-01",
          periodEnd: "2026-12-31",
        },
        {
          amount: "500",
          used: "100",
          currency: "USD",
          periodStart: "2026-12-01",
          periodEnd: "2026-12-31",
        },
        {
          amount: "3000",
          used: "700",
          currency: "IDR",
          periodStart: "2026-12-01",
          periodEnd: "2027-02-28",
        },
        {
          amount: "600",
          used: "100",
          currency: "IDR",
          periodStart: "2026-11-15",
          periodEnd: "2026-12-15",
        },
        {
          amount: "900",
          used: "0",
          currency: "IDR",
          periodStart: "2027-01-01",
          periodEnd: "2027-01-31",
        },
      ],
      "2026-12-01",
      "2026-12-31",
    );

    assert.equal(monthlyBudgets.length, 3);
    assert.equal(monthlyBudgets[0].amount, "1000");
  });

  it("calculates remaining budget without floating-point rounding", () => {
    const summary = summarizeBudgetOverview([
      { amount: "3000000.0001", used: "1950000.0001" },
      { amount: "2000000", used: "1300000" },
    ]);

    assert.equal(summary.spent, "3250000.0001");
    assert.equal(summary.remaining, "1750000.0000");
  });

  it("clamps remaining budget at zero after overspending", () => {
    const summary = summarizeBudgetOverview([
      { amount: "100", used: "125.25" },
    ]);

    assert.equal(summary.remaining, "0.0000");
  });

  it("returns zeroed totals when there are no monthly IDR budgets", () => {
    assert.deepEqual(summarizeBudgetOverview([]), {
      spent: "0.0000",
      remaining: "0.0000",
    });
  });
});
