import { sql } from "drizzle-orm";
import {
  boolean,
  check,
  index,
  numeric,
  pgTable,
  text,
  timestamp,
  unique,
  uuid,
  varchar,
} from "drizzle-orm/pg-core";

export const financialAccounts = pgTable(
  "financial_accounts",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: text("user_id").notNull(),
    name: text("name").notNull(),
    type: text("type").notNull(),
    initialBalance: numeric("initial_balance", {
      precision: 19,
      scale: 4,
    })
      .notNull()
      .default("0"),
    currency: varchar("currency", { length: 3 }).notNull().default("IDR"),
    icon: text("icon"),
    color: text("color"),
    isArchived: boolean("is_archived").notNull().default(false),
    archivedAt: timestamp("archived_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow()
      .$onUpdate(() => new Date()),
  },
  (table) => [
    unique("financial_accounts_user_id_id_unique").on(
      table.userId,
      table.id,
    ),
    check(
      "financial_accounts_type_check",
      sql`${table.type} IN ('cash', 'bank', 'ewallet', 'savings', 'other')`,
    ),
    check(
      "financial_accounts_balance_check",
      sql`${table.initialBalance} BETWEEN -999999999999999.9999 AND 999999999999999.9999`,
    ),
    check(
      "financial_accounts_archive_check",
      sql`(${table.isArchived} = FALSE AND ${table.archivedAt} IS NULL)
        OR (${table.isArchived} = TRUE AND ${table.archivedAt} IS NOT NULL)`,
    ),
    index("financial_accounts_user_archive_idx").on(
      table.userId,
      table.isArchived,
    ),
  ],
);

export type FinancialAccount = typeof financialAccounts.$inferSelect;
export type NewFinancialAccount = typeof financialAccounts.$inferInsert;
