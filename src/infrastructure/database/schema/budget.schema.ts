import { sql } from "drizzle-orm";
import {
  check,
  date,
  foreignKey,
  index,
  numeric,
  pgTable,
  text,
  timestamp,
  unique,
  uuid,
  varchar,
} from "drizzle-orm/pg-core";
import { categories } from "./category.schema";

export type BudgetType = "category" | "transaction";

export const budgets = pgTable(
  "budgets",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: text("user_id").notNull(),
    budgetType: text("budget_type").$type<BudgetType>().notNull().default("category"),
    categoryId: uuid("category_id"),
    name: text("name").notNull(),
    amount: numeric("amount", { precision: 19, scale: 4 }).notNull(),
    currency: varchar("currency", { length: 3 }).notNull().default("IDR"),
    periodStart: date("period_start").notNull(),
    periodEnd: date("period_end").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow()
      .$onUpdate(() => new Date()),
  },
  (table) => [
    unique("budgets_user_id_id_unique").on(table.userId, table.id),
    foreignKey({
      name: "budgets_user_category_fk",
      columns: [table.userId, table.categoryId],
      foreignColumns: [categories.userId, categories.id],
    }).onDelete("restrict"),
    check(
      "budgets_type_category_check",
      sql`(
        ${table.budgetType} = 'category'
        AND ${table.categoryId} IS NOT NULL
      ) OR (
        ${table.budgetType} = 'transaction'
        AND ${table.categoryId} IS NULL
      )`,
    ),
    check(
      "budgets_amount_check",
      sql`${table.amount} > 0 AND ${table.amount} <= 999999999999999.9999`,
    ),
    check(
      "budgets_period_check",
      sql`${table.periodEnd} >= ${table.periodStart}`,
    ),
    index("budgets_user_period_idx").on(
      table.userId,
      table.periodStart,
      table.periodEnd,
    ),
    index("budgets_user_category_idx").on(table.userId, table.categoryId),
  ],
);

export type Budget = typeof budgets.$inferSelect;
export type NewBudget = typeof budgets.$inferInsert;
