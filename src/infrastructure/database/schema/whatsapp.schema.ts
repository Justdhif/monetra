import { sql } from "drizzle-orm";
import {
  check,
  foreignKey,
  index,
  jsonb,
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

export type WhatsAppTransactionInput = {
  type: "income" | "expense" | "transfer" | "adjustment";
  amount: string;
  accountId: string;
  destinationAccountId?: string;
  categoryId?: string;
  budgetId?: string;
  adjustmentDirection?: "increase" | "decrease";
  description?: string;
  occurredAt: string;
};

export type WhatsAppTransactionPreview = {
  type: WhatsAppTransactionInput["type"];
  amount: string;
  currency: string;
  accountName: string;
  destinationAccountName?: string;
  categoryName?: string | null;
  budgetName?: string;
  adjustmentDirection?: "increase" | "decrease";
  description?: string;
  occurredAt: string;
  attachmentCount?: number;
};

export type WhatsAppBudgetInput = {
  budgetType: "category" | "transaction";
  categoryId?: string;
  name: string;
  amount: string;
  currency: string;
  periodStart: string;
  periodEnd: string;
};

export type WhatsAppBudgetPreview = Omit<
  WhatsAppBudgetInput,
  "categoryId"
> & {
  categoryId?: string | null;
  categoryName?: string | null;
  used?: string;
  remaining?: string;
  status?: string;
};

export type WhatsAppPendingActionPayload =
  | {
      kind: "transaction-create";
      recordId: string;
      input: WhatsAppTransactionInput;
      after: WhatsAppTransactionPreview;
      accountsToCreate?: Array<{
        id: string;
        name: string;
        type: "cash" | "bank" | "ewallet" | "savings" | "other";
        currency: string;
      }>;
    }
  | {
      kind: "transaction-update";
      transactionId: string;
      input: WhatsAppTransactionInput;
      before: WhatsAppTransactionPreview;
      after: WhatsAppTransactionPreview;
      attachmentReplacement?: {
        attachmentId: string;
        attachmentNumber: number;
        previousStorageKey: string;
        mediaId: string;
        mimeType: string;
      };
      attachmentAddition?: {
        mediaId: string;
        mimeType: string;
      };
    }
  | {
      kind: "transaction-delete";
      transactionId: string;
      before: WhatsAppTransactionPreview;
    }
  | {
      kind: "budget-create";
      recordId: string;
      input: WhatsAppBudgetInput;
      after: WhatsAppBudgetPreview;
    }
  | {
      kind: "budget-update";
      budgetId: string;
      input: WhatsAppBudgetInput;
      before: WhatsAppBudgetPreview;
      after: WhatsAppBudgetPreview;
    }
  | {
      kind: "budget-delete";
      budgetId: string;
      before: WhatsAppBudgetPreview;
    };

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

export const whatsappConversationTurns = pgTable(
  "whatsapp_conversation_turns",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: text("user_id")
      .notNull()
      .references(() => whatsappConnections.userId, { onDelete: "cascade" }),
    sourceMessageId: text("source_message_id").notNull(),
    userMessage: text("user_message").notNull(),
    assistantMessage: text("assistant_message").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    unique("whatsapp_conversation_source_message_unique").on(
      table.sourceMessageId,
    ),
    index("whatsapp_conversation_user_created_at_idx").on(
      table.userId,
      table.createdAt,
    ),
  ],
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

export const whatsappPendingActions = pgTable(
  "whatsapp_pending_actions",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: text("user_id").notNull(),
    senderId: text("sender_id").notNull(),
    sourceMessageId: text("source_message_id").notNull(),
    confirmationMessageId: text("confirmation_message_id"),
    confirmationCodeHash: text("confirmation_code_hash").notNull(),
    actionType: text("action_type").notNull(),
    payload: jsonb("payload").$type<WhatsAppPendingActionPayload>().notNull(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    status: text("status").notNull().default("pending"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    unique("whatsapp_pending_actions_source_message_unique").on(
      table.sourceMessageId,
    ),
    unique("whatsapp_pending_actions_confirmation_message_unique").on(
      table.confirmationMessageId,
    ),
    unique("whatsapp_pending_actions_confirmation_code_unique").on(
      table.confirmationCodeHash,
    ),
    check(
      "whatsapp_pending_actions_type_check",
      sql`${table.actionType} IN (
        'transaction-create',
        'transaction-update',
        'transaction-delete',
        'budget-create',
        'budget-update',
        'budget-delete'
      )`,
    ),
    check(
      "whatsapp_pending_actions_status_check",
      sql`${table.status} IN ('pending', 'confirmed', 'cancelled', 'expired')`,
    ),
    index("whatsapp_pending_actions_sender_status_idx").on(
      table.senderId,
      table.status,
      table.expiresAt,
    ),
    index("whatsapp_pending_actions_user_created_idx").on(
      table.userId,
      table.createdAt,
    ),
  ],
);

export const whatsappAttachmentDrafts = pgTable(
  "whatsapp_attachment_drafts",
  {
    sourceMessageId: text("source_message_id").primaryKey(),
    userId: text("user_id").notNull(),
    senderId: text("sender_id").notNull(),
    mediaId: text("media_id").notNull(),
    mimeType: varchar("mime_type", { length: 100 }).notNull(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    check(
      "whatsapp_attachment_drafts_mime_check",
      sql`${table.mimeType} IN (
        'image/jpeg',
        'image/png',
        'image/webp',
        'audio/flac',
        'audio/mp4',
        'audio/mpeg',
        'audio/ogg',
        'audio/wav',
        'audio/webm'
      )`,
    ),
    index("whatsapp_attachment_drafts_sender_expiry_idx").on(
      table.senderId,
      table.expiresAt,
    ),
    index("whatsapp_attachment_drafts_expiry_idx").on(table.expiresAt),
  ],
);

export type WhatsAppConnection = typeof whatsappConnections.$inferSelect;
export type WhatsAppPendingTransaction =
  typeof whatsappPendingTransactions.$inferSelect;
export type WhatsAppPendingAction = typeof whatsappPendingActions.$inferSelect;
export type WhatsAppAttachmentDraft = typeof whatsappAttachmentDrafts.$inferSelect;
