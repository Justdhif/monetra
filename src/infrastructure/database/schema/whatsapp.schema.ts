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
  varchar,
} from "drizzle-orm/pg-core";
import { categories } from "./category.schema";
import { financialAccounts } from "./financial_account.schema";

export const whatsappConnections = pgTable(
  "whatsapp_connections",
  {
    userId: text("user_id").primaryKey(),
    waId: text("wa_id").notNull(),
    linkedAt: timestamp("linked_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [unique("whatsapp_connections_wa_id_unique").on(table.waId)],
);

export const whatsappLinkCodes = pgTable(
  "whatsapp_link_codes",
  {
    tokenHash: text("token_hash").primaryKey(),
    userId: text("user_id").notNull(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [index("whatsapp_link_codes_user_id_idx").on(table.userId)],
);

export const whatsappPendingTransactions = pgTable(
  "whatsapp_pending_transactions",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: text("user_id").notNull(),
    senderId: text("sender_id").notNull(),
    sourceMessageId: text("source_message_id").notNull(),
    confirmationMessageId: text("confirmation_message_id"),
    confirmationCodeHash: text("confirmation_code_hash").notNull(),
    type: text("type").notNull(),
    amount: numeric("amount", { precision: 19, scale: 4 }).notNull(),
    accountId: uuid("account_id").notNull(),
    accountCurrency: varchar("account_currency", { length: 3 }).notNull(),
    categoryId: uuid("category_id").notNull(),
    description: text("description"),
    occurredAt: timestamp("occurred_at", { withTimezone: true }).notNull(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    status: text("status").notNull().default("pending"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    unique("whatsapp_pending_source_message_unique").on(
      table.sourceMessageId,
    ),
    unique("whatsapp_pending_confirmation_message_unique").on(
      table.confirmationMessageId,
    ),
    unique("whatsapp_pending_confirmation_code_unique").on(
      table.confirmationCodeHash,
    ),
    foreignKey({
      name: "whatsapp_pending_account_fk",
      columns: [table.userId, table.accountId],
      foreignColumns: [financialAccounts.userId, financialAccounts.id],
    }).onDelete("restrict"),
    foreignKey({
      name: "whatsapp_pending_category_fk",
      columns: [table.userId, table.categoryId],
      foreignColumns: [categories.userId, categories.id],
    }).onDelete("restrict"),
    check(
      "whatsapp_pending_type_check",
      sql`${table.type} IN ('income', 'expense')`,
    ),
    check(
      "whatsapp_pending_amount_check",
      sql`${table.amount} > 0 AND ${table.amount} <= 999999999999999.9999`,
    ),
    check(
      "whatsapp_pending_status_check",
      sql`${table.status} IN ('pending', 'confirmed', 'cancelled', 'expired')`,
    ),
    check(
      "whatsapp_pending_description_check",
      sql`${table.description} IS NULL OR length(${table.description}) <= 200`,
    ),
    index("whatsapp_pending_sender_status_idx").on(
      table.senderId,
      table.status,
      table.expiresAt,
    ),
    index("whatsapp_pending_user_created_idx").on(
      table.userId,
      table.createdAt,
    ),
  ],
);

export type WhatsAppConnection = typeof whatsappConnections.$inferSelect;
export type WhatsAppPendingTransaction =
  typeof whatsappPendingTransactions.$inferSelect;
