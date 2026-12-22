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
  uuid,
  varchar,
} from "drizzle-orm/pg-core";
import { categories } from "./category.schema";

export const budgets = pgTable(
  "budgets",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: text("user_id").notNull(),
    categoryId: uuid("category_id").notNull(),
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
    foreignKey({
      name: "budgets_user_category_fk",
      columns: [table.userId, table.categoryId],
      foreignColumns: [categories.userId, categories.id],
    }).onDelete("restrict"),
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
