import { sql } from "drizzle-orm";
import {
  check,
  foreignKey,
  index,
  numeric,
  pgTable,
  text,
  timestamp,
  unique,
  uuid,
} from "drizzle-orm/pg-core";
import { categories } from "./category.schema";
import { budgets } from "./budget.schema";
import { financialAccounts } from "./financial_account.schema";

export const transactions = pgTable(
  "transactions",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: text("user_id").notNull(),
    accountId: uuid("account_id").notNull(),
    destinationAccountId: uuid("destination_account_id"),
    categoryId: uuid("category_id"),
    budgetId: uuid("budget_id"),
    type: text("type").notNull(),
    amount: numeric("amount", { precision: 19, scale: 4 }).notNull(),
    adjustmentDirection: text("adjustment_direction"),
    description: text("description"),
    occurredAt: timestamp("occurred_at", { withTimezone: true }).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow()
      .$onUpdate(() => new Date()),
  },
  (table) => [
    unique("transactions_user_id_id_unique").on(table.userId, table.id),
    foreignKey({
      name: "transactions_source_account_fk",
      columns: [table.userId, table.accountId],
      foreignColumns: [financialAccounts.userId, financialAccounts.id],
    }).onDelete("restrict"),
    foreignKey({
      name: "transactions_destination_account_fk",
      columns: [table.userId, table.destinationAccountId],
      foreignColumns: [financialAccounts.userId, financialAccounts.id],
    }).onDelete("restrict"),
    foreignKey({
      name: "transactions_category_fk",
      columns: [table.userId, table.categoryId],
      foreignColumns: [categories.userId, categories.id],
    }).onDelete("restrict"),
    foreignKey({
      name: "transactions_user_budget_fk",
      columns: [table.userId, table.budgetId],
      foreignColumns: [budgets.userId, budgets.id],
    }).onDelete("restrict"),
    check(
      "transactions_budget_type_check",
      sql`${table.budgetId} IS NULL OR ${table.type} = 'expense'`,
    ),
    check(
      "transactions_type_check",
      sql`${table.type} IN ('income', 'expense', 'transfer', 'adjustment')`,
    ),
    check(
      "transactions_amount_check",
      sql`${table.amount} > 0 AND ${table.amount} <= 999999999999999.9999`,
    ),
    check(
      "transactions_transfer_check",
      sql`(
        ${table.type} = 'transfer'
        AND ${table.destinationAccountId} IS NOT NULL
        AND ${table.destinationAccountId} <> ${table.accountId}
        AND ${table.categoryId} IS NULL
        AND ${table.adjustmentDirection} IS NULL
      ) OR (
        ${table.type} <> 'transfer'
        AND ${table.destinationAccountId} IS NULL
      )`,
    ),
    check(
      "transactions_adjustment_check",
      sql`(
        ${table.type} = 'adjustment'
        AND ${table.adjustmentDirection} IN ('increase', 'decrease')
        AND ${table.categoryId} IS NULL
      ) OR (
        ${table.type} <> 'adjustment'
        AND ${table.adjustmentDirection} IS NULL
      )`,
    ),
    index("transactions_user_occurred_at_idx").on(
      table.userId,
      table.occurredAt,
    ),
    index("transactions_user_account_occurred_at_idx").on(
      table.userId,
      table.accountId,
      table.occurredAt,
    ),
    index("transactions_user_destination_occurred_at_idx").on(
      table.userId,
      table.destinationAccountId,
      table.occurredAt,
    ),
    index("transactions_user_category_occurred_at_idx").on(
      table.userId,
      table.categoryId,
      table.occurredAt,
    ),
    index("transactions_user_budget_occurred_at_idx").on(
      table.userId,
      table.budgetId,
      table.occurredAt,
    ),
  ],
);

export type Transaction = typeof transactions.$inferSelect;
export type NewTransaction = typeof transactions.$inferInsert;
