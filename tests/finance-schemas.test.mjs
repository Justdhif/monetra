import assert from "node:assert/strict";
import test from "node:test";
import { budgetSchema, transactionSchema } from "../src/lib/validators/finance-schemas.ts";

const accountId = "123e4567-e89b-12d3-a456-426614174000";
const otherAccountId = "123e4567-e89b-12d3-a456-426614174001";
const categoryId = "123e4567-e89b-12d3-a456-426614174002";

test("validates a decimal-safe expense transaction", () => {
  const result = transactionSchema.safeParse({
    type: "expense",
    amount: "12.3401",
    accountId,
    categoryId,
    occurredAt: "2026-01-31",
  });

  assert.equal(result.success, true);
});

test("rejects a transfer without a distinct destination account", () => {
  const validTransfer = transactionSchema.safeParse({
    type: "transfer",
    amount: "100",
    accountId,
    destinationAccountId: otherAccountId,
    occurredAt: "2026-01-31",
  });
  assert.equal(validTransfer.success, true);

  for (const destinationAccountId of ["", accountId]) {
    const result = transactionSchema.safeParse({
      type: "transfer",
      amount: "100",
      accountId,
      destinationAccountId,
      occurredAt: "2026-01-31",
    });

    assert.equal(result.success, false);
  }
});

test("requires an adjustment direction and positive amount precision", () => {
  const missingDirection = transactionSchema.safeParse({
    type: "adjustment",
    amount: "1",
    accountId,
    occurredAt: "2026-01-31",
  });
  const invalidPrecision = transactionSchema.safeParse({
    type: "income",
    amount: "1.00001",
    accountId,
    categoryId,
    occurredAt: "2026-01-31",
  });

  assert.equal(missingDirection.success, false);
  assert.equal(invalidPrecision.success, false);
});

test("rejects budget periods with end dates before start dates", () => {
  const result = budgetSchema.safeParse({
    categoryId,
    name: "Monthly groceries",
    amount: "500.00",
    currency: "IDR",
    periodStart: "2026-02-01",
    periodEnd: "2026-01-31",
  });

  assert.equal(result.success, false);
});
