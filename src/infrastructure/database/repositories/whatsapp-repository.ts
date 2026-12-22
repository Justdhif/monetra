import "server-only";

import { randomBytes } from "node:crypto";
import { and, eq, gt, lt, sql } from "drizzle-orm";
import { db } from "@/infrastructure/database/client";
import { categories } from "@/infrastructure/database/schema/category.schema";
import { financialAccounts } from "@/infrastructure/database/schema/financial_account.schema";
import {
  whatsappConnections,
  whatsappLinkCodes,
  whatsappPendingTransactions,
} from "@/infrastructure/database/schema/whatsapp.schema";
import {
  FinanceInputError,
  type TransactionInput,
  validateTransaction,
} from "@/infrastructure/database/repositories/finance-repository";
import { hashWhatsAppToken } from "@/lib/whatsapp-security";

const LINK_CODE_TTL_MS = 10 * 60 * 1000;
const CONFIRMATION_CODE_TTL_MS = 15 * 60 * 1000;

export type WhatsAppTransactionDraft = TransactionInput & {
  type: "income" | "expense";
  categoryId: string;
  accountCurrency: string;
};

export async function getWhatsAppConnection(userId: string) {
  const [connection] = await db
    .select({
      waId: whatsappConnections.waId,
      linkedAt: whatsappConnections.linkedAt,
    })
    .from(whatsappConnections)
    .where(eq(whatsappConnections.userId, userId))
    .limit(1);

  return connection ?? null;
}

export async function createWhatsAppLinkCode(userId: string) {
  const code = randomBytes(8).toString("hex").toUpperCase();
  const expiresAt = new Date(Date.now() + LINK_CODE_TTL_MS);

  await db
    .delete(whatsappLinkCodes)
    .where(eq(whatsappLinkCodes.userId, userId));
  await db.insert(whatsappLinkCodes).values({
    tokenHash: hashWhatsAppToken(code),
    userId,
    expiresAt,
  });

  return { code, expiresAt };
}

export async function linkWhatsAppConnection(
  waId: string,
  code: string,
): Promise<"linked" | "invalid" | "already-linked"> {
  const tokenHash = hashWhatsAppToken(code);
  const [existingConnection] = await db
    .select({ userId: whatsappConnections.userId })
    .from(whatsappConnections)
    .where(eq(whatsappConnections.waId, waId))
    .limit(1);

  if (existingConnection) {
    const [linkCode] = await db
      .select({ userId: whatsappLinkCodes.userId })
      .from(whatsappLinkCodes)
      .where(
        and(
          eq(whatsappLinkCodes.tokenHash, tokenHash),
          gt(whatsappLinkCodes.expiresAt, new Date()),
        ),
      )
      .limit(1);

    if (linkCode && existingConnection.userId !== linkCode.userId) {
      return "already-linked";
    }
  }

  const result = await db.execute(sql`
    WITH consumed AS (
      DELETE FROM whatsapp_link_codes
      WHERE token_hash = ${tokenHash}
        AND expires_at > now()
      RETURNING user_id
    )
    INSERT INTO whatsapp_connections (user_id, wa_id, linked_at)
    SELECT user_id, ${waId}, now()
    FROM consumed
    ON CONFLICT (user_id)
    DO UPDATE SET wa_id = EXCLUDED.wa_id, linked_at = now()
    RETURNING user_id
  `);

  return result.rows.length ? "linked" : "invalid";
}

export async function removeWhatsAppConnection(userId: string) {
  await db
    .delete(whatsappConnections)
    .where(eq(whatsappConnections.userId, userId));
  await db
    .delete(whatsappLinkCodes)
    .where(eq(whatsappLinkCodes.userId, userId));
}

export async function getWhatsAppConnectionBySender(waId: string) {
  const [connection] = await db
    .select({ userId: whatsappConnections.userId })
    .from(whatsappConnections)
    .where(eq(whatsappConnections.waId, waId))
    .limit(1);

  return connection ?? null;
}

export async function getWhatsAppPendingTransactionBySource(
  userId: string,
  senderId: string,
  sourceMessageId: string,
) {
  const [pending] = await db
    .select({
      status: whatsappPendingTransactions.status,
      expiresAt: whatsappPendingTransactions.expiresAt,
      type: whatsappPendingTransactions.type,
      amount: whatsappPendingTransactions.amount,
      accountName: financialAccounts.name,
      accountCurrency: whatsappPendingTransactions.accountCurrency,
      categoryName: categories.name,
      description: whatsappPendingTransactions.description,
      occurredAt: whatsappPendingTransactions.occurredAt,
    })
    .from(whatsappPendingTransactions)
    .innerJoin(
      financialAccounts,
      and(
        eq(financialAccounts.userId, whatsappPendingTransactions.userId),
        eq(financialAccounts.id, whatsappPendingTransactions.accountId),
      ),
    )
    .innerJoin(
      categories,
      and(
        eq(categories.userId, whatsappPendingTransactions.userId),
        eq(categories.id, whatsappPendingTransactions.categoryId),
      ),
    )
    .where(
      and(
        eq(whatsappPendingTransactions.userId, userId),
        eq(whatsappPendingTransactions.senderId, senderId),
        eq(whatsappPendingTransactions.sourceMessageId, sourceMessageId),
      ),
    )
    .limit(1);

  return pending ?? null;
}

export async function createWhatsAppPendingTransaction(
  userId: string,
  senderId: string,
  sourceMessageId: string,
  confirmationCode: string,
  draft: WhatsAppTransactionDraft,
) {
  await validateTransaction(userId, draft);

  await db
    .update(whatsappPendingTransactions)
    .set({ status: "expired" })
    .where(
      and(
        eq(whatsappPendingTransactions.userId, userId),
        eq(whatsappPendingTransactions.status, "pending"),
        lt(whatsappPendingTransactions.expiresAt, new Date()),
      ),
    );

  const [pending] = await db
    .insert(whatsappPendingTransactions)
    .values({
      userId,
      senderId,
      sourceMessageId,
      confirmationCodeHash: hashWhatsAppToken(confirmationCode),
      type: draft.type,
      amount: draft.amount,
      accountId: draft.accountId,
      accountCurrency: draft.accountCurrency,
      categoryId: draft.categoryId,
      description: draft.description ?? null,
      occurredAt: draft.occurredAt,
      expiresAt: new Date(Date.now() + CONFIRMATION_CODE_TTL_MS),
    })
    .onConflictDoNothing({
      target: whatsappPendingTransactions.sourceMessageId,
    })
    .returning({ id: whatsappPendingTransactions.id });

  if (pending) {
    return "created";
  }

  const [existing] = await db
    .select({
      status: whatsappPendingTransactions.status,
      expiresAt: whatsappPendingTransactions.expiresAt,
    })
    .from(whatsappPendingTransactions)
    .where(
      and(
        eq(whatsappPendingTransactions.userId, userId),
        eq(whatsappPendingTransactions.senderId, senderId),
        eq(whatsappPendingTransactions.sourceMessageId, sourceMessageId),
      ),
    )
    .limit(1);

  if (existing?.status === "confirmed") {
    return "confirmed";
  }
  return existing?.status === "pending" && existing.expiresAt > new Date()
    ? "pending"
    : "expired";
}

export async function confirmWhatsAppPendingTransaction(
  senderId: string,
  code: string,
  confirmationMessageId: string,
): Promise<"confirmed" | "already-confirmed" | "expired" | "invalid"> {
  const confirmationCodeHash = hashWhatsAppToken(code);
  const [pending] = await db
    .select()
    .from(whatsappPendingTransactions)
    .where(
      and(
        eq(whatsappPendingTransactions.senderId, senderId),
        eq(whatsappPendingTransactions.confirmationCodeHash, confirmationCodeHash),
      ),
    )
    .limit(1);

  if (!pending) {
    return "invalid";
  }
  if (pending.status === "confirmed") {
    return "already-confirmed";
  }
  if (pending.status !== "pending" || pending.expiresAt <= new Date()) {
    return "expired";
  }

  const [account] = await db
    .select({ currency: financialAccounts.currency })
    .from(financialAccounts)
    .where(
      and(
        eq(financialAccounts.id, pending.accountId),
        eq(financialAccounts.userId, pending.userId),
        eq(financialAccounts.isArchived, false),
      ),
    )
    .limit(1);

  if (!account || account.currency !== pending.accountCurrency) {
    throw new FinanceInputError(
      "The selected account changed after this draft was created.",
    );
  }

  const type = pending.type;
  if (type !== "income" && type !== "expense") {
    throw new FinanceInputError("The pending transaction type is invalid.");
  }

  const transactionInput: TransactionInput = {
    type,
    amount: pending.amount,
    accountId: pending.accountId,
    categoryId: pending.categoryId,
    description: pending.description ?? undefined,
    occurredAt: pending.occurredAt,
  };
  await validateTransaction(pending.userId, transactionInput);

  const result = await db.execute(sql`
    WITH claimed AS (
      UPDATE whatsapp_pending_transactions
      SET status = 'confirmed', confirmation_message_id = ${confirmationMessageId}
      WHERE id = ${pending.id}
        AND sender_id = ${senderId}
        AND status = 'pending'
        AND expires_at > now()
      RETURNING user_id, account_id, category_id, type, amount, description, occurred_at
    ),
    inserted AS (
      INSERT INTO transactions (
        user_id, account_id, category_id, type, amount, description, occurred_at
      )
      SELECT user_id, account_id, category_id, type, amount, description, occurred_at
      FROM claimed
      RETURNING id
    )
    SELECT id FROM inserted
  `);

  if (result.rows.length) {
    return "confirmed";
  }

  const [latest] = await db
    .select({ status: whatsappPendingTransactions.status })
    .from(whatsappPendingTransactions)
    .where(eq(whatsappPendingTransactions.id, pending.id))
    .limit(1);

  return latest?.status === "confirmed" ? "already-confirmed" : "expired";
}

export async function cancelWhatsAppPendingTransaction(
  senderId: string,
  code: string,
): Promise<"cancelled" | "already-confirmed" | "invalid"> {
  const confirmationCodeHash = hashWhatsAppToken(code);
  const [pending] = await db
    .select({
      id: whatsappPendingTransactions.id,
      status: whatsappPendingTransactions.status,
      expiresAt: whatsappPendingTransactions.expiresAt,
    })
    .from(whatsappPendingTransactions)
    .where(
      and(
        eq(whatsappPendingTransactions.senderId, senderId),
        eq(whatsappPendingTransactions.confirmationCodeHash, confirmationCodeHash),
      ),
    )
    .limit(1);

  if (!pending) {
    return "invalid";
  }
  if (pending.status === "confirmed") {
    return "already-confirmed";
  }
  if (pending.status !== "pending" || pending.expiresAt <= new Date()) {
    return "invalid";
  }

  const [cancelled] = await db
    .update(whatsappPendingTransactions)
    .set({ status: "cancelled" })
    .where(
      and(
        eq(whatsappPendingTransactions.id, pending.id),
        eq(whatsappPendingTransactions.status, "pending"),
        gt(whatsappPendingTransactions.expiresAt, new Date()),
      ),
    )
    .returning({ id: whatsappPendingTransactions.id });

  return cancelled ? "cancelled" : "invalid";
}

export async function getWhatsAppTransactionOptions(userId: string) {
  const [accounts, userCategories] = await Promise.all([
    db
      .select({
        id: financialAccounts.id,
        name: financialAccounts.name,
        currency: financialAccounts.currency,
      })
      .from(financialAccounts)
      .where(
        and(
          eq(financialAccounts.userId, userId),
          eq(financialAccounts.isArchived, false),
        ),
      ),
    db
      .select({
        id: categories.id,
        name: categories.name,
        type: categories.type,
      })
      .from(categories)
      .where(
        and(
          eq(categories.userId, userId),
          eq(categories.isArchived, false),
        ),
      ),
  ]);

  return { accounts, categories: userCategories };
}

export async function getWhatsAppProfileTimezone(userId: string) {
  const result = await db.execute(sql`
    SELECT timezone
    FROM user_profiles
    WHERE user_id = ${userId}
    LIMIT 1
  `);

  const timezone = result.rows[0]?.timezone;
  return typeof timezone === "string" ? timezone : "Asia/Jakarta";
}
