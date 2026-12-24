import "server-only";

import { randomBytes } from "node:crypto";
import { and, desc, eq, gt, lt, sql } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import { db } from "@/infrastructure/database/client";
import { categories } from "@/infrastructure/database/schema/category.schema";
import { budgets } from "@/infrastructure/database/schema/budget.schema";
import { financialAccounts } from "@/infrastructure/database/schema/financial_account.schema";
import {
  transactionAttachments,
} from "@/infrastructure/database/schema/transaction_attachment.schema";
import { transactions } from "@/infrastructure/database/schema/transaction.schema";
import {
  whatsappConversationTurns,
  whatsappConnections,
  whatsappAttachmentDrafts,
  whatsappLinkCodes,
  whatsappPendingActions,
  whatsappPendingTransactions,
  type WhatsAppPendingActionPayload,
} from "@/infrastructure/database/schema/whatsapp.schema";
import {
  FinanceInputError,
  type TransactionInput,
  validateTransaction,
} from "@/infrastructure/database/repositories/finance-repository";
import { hashWhatsAppToken } from "@/lib/whatsapp-security";

const LINK_CODE_TTL_MS = 10 * 60 * 1000;
const CONFIRMATION_CODE_TTL_MS = 15 * 60 * 1000;
const ATTACHMENT_DRAFT_TTL_MS = 10 * 60 * 1000;
const WHATSAPP_CONVERSATION_TTL_MS = 24 * 60 * 60 * 1000;
const WHATSAPP_CONVERSATION_TURN_LIMIT = 10;

export type WhatsAppTransactionDraft = TransactionInput & {
  type: "income" | "expense";
  categoryId: string;
  accountCurrency: string;
};

export type WhatsAppUserProfile = {
  authName: string;
  avatarUrl: string | null;
  displayName: string | null;
  defaultCurrency: string | null;
  timezone: string | null;
};

export async function getWhatsAppUserProfile(userId: string) {
  const result = await db.execute<WhatsAppUserProfile>(sql`
    SELECT
      auth_user.name AS "authName",
      auth_user.image AS "avatarUrl",
      profile.display_name AS "displayName",
      profile.default_currency AS "defaultCurrency",
      profile.timezone AS "timezone"
    FROM neon_auth."user" AS auth_user
    LEFT JOIN public.user_profiles AS profile
      ON profile.user_id = auth_user.id::text
    WHERE auth_user.id::text = ${userId}
    LIMIT 1
  `);

  return result.rows[0] ?? null;
}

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
  await db
    .delete(whatsappAttachmentDrafts)
    .where(eq(whatsappAttachmentDrafts.userId, userId));
}

export async function getWhatsAppConnectionBySender(waId: string) {
  const [connection] = await db
    .select({ userId: whatsappConnections.userId })
    .from(whatsappConnections)
    .where(eq(whatsappConnections.waId, waId))
    .limit(1);

  return connection ?? null;
}

export async function getWhatsAppConversationHistory(userId: string) {
  const cutoff = new Date(Date.now() - WHATSAPP_CONVERSATION_TTL_MS);
  await db
    .delete(whatsappConversationTurns)
    .where(
      and(
        eq(whatsappConversationTurns.userId, userId),
        lt(whatsappConversationTurns.createdAt, cutoff),
      ),
    );

  const turns = await db
    .select({
      userMessage: whatsappConversationTurns.userMessage,
      assistantMessage: whatsappConversationTurns.assistantMessage,
    })
    .from(whatsappConversationTurns)
    .where(
      and(
        eq(whatsappConversationTurns.userId, userId),
        gt(whatsappConversationTurns.createdAt, cutoff),
      ),
    )
    .orderBy(
      desc(whatsappConversationTurns.createdAt),
      desc(whatsappConversationTurns.id),
    )
    .limit(WHATSAPP_CONVERSATION_TURN_LIMIT);

  return turns.reverse();
}

export async function saveWhatsAppConversationTurn(
  userId: string,
  sourceMessageId: string,
  userMessage: string,
  assistantMessage: string,
) {
  const cutoff = new Date(Date.now() - WHATSAPP_CONVERSATION_TTL_MS);
  await db
    .insert(whatsappConversationTurns)
    .values({
      userId,
      sourceMessageId,
      userMessage,
      assistantMessage,
    })
    .onConflictDoNothing({
      target: whatsappConversationTurns.sourceMessageId,
    });

  await db.execute(sql`
    DELETE FROM whatsapp_conversation_turns
    WHERE user_id = ${userId}
      AND (
        created_at < ${cutoff}
        OR id NOT IN (
          SELECT id
          FROM whatsapp_conversation_turns
          WHERE user_id = ${userId}
            AND created_at >= ${cutoff}
          ORDER BY created_at DESC, id DESC
          LIMIT ${WHATSAPP_CONVERSATION_TURN_LIMIT}
        )
      )
  `);
}

export async function cleanupExpiredWhatsAppConversationTurns() {
  const cutoff = new Date(Date.now() - WHATSAPP_CONVERSATION_TTL_MS);
  await db
    .delete(whatsappConversationTurns)
    .where(lt(whatsappConversationTurns.createdAt, cutoff));
}

export async function cleanupExpiredWhatsAppAttachmentDrafts() {
  await db
    .delete(whatsappAttachmentDrafts)
    .where(lt(whatsappAttachmentDrafts.expiresAt, new Date()));
}

export async function saveWhatsAppAttachmentDraft(
  userId: string,
  senderId: string,
  sourceMessageId: string,
  mediaId: string,
  mimeType: string,
) {
  const now = new Date();
  const expiresAt = new Date(now.getTime() + ATTACHMENT_DRAFT_TTL_MS);
  const [created] = await db
    .insert(whatsappAttachmentDrafts)
    .values({
      sourceMessageId,
      userId,
      senderId,
      mediaId,
      mimeType,
      expiresAt,
    })
    .onConflictDoNothing({
      target: whatsappAttachmentDrafts.sourceMessageId,
    })
    .returning();

  if (created) return created;

  const [existing] = await db
    .select()
    .from(whatsappAttachmentDrafts)
    .where(
      and(
        eq(whatsappAttachmentDrafts.sourceMessageId, sourceMessageId),
        eq(whatsappAttachmentDrafts.userId, userId),
        eq(whatsappAttachmentDrafts.senderId, senderId),
        gt(whatsappAttachmentDrafts.expiresAt, now),
      ),
    )
    .limit(1);

  return existing ?? null;
}

export async function getWhatsAppAttachmentDraft(
  userId: string,
  senderId: string,
  sourceMessageId: string,
) {
  const [draft] = await db
    .select()
    .from(whatsappAttachmentDrafts)
    .where(
      and(
        eq(whatsappAttachmentDrafts.userId, userId),
        eq(whatsappAttachmentDrafts.senderId, senderId),
        eq(whatsappAttachmentDrafts.sourceMessageId, sourceMessageId),
        gt(whatsappAttachmentDrafts.expiresAt, new Date()),
      ),
    )
    .limit(1);

  return draft ?? null;
}

export async function deleteWhatsAppAttachmentDraft(
  userId: string,
  senderId: string,
  sourceMessageId: string,
) {
  await db
    .delete(whatsappAttachmentDrafts)
    .where(
      and(
        eq(whatsappAttachmentDrafts.userId, userId),
        eq(whatsappAttachmentDrafts.senderId, senderId),
        eq(whatsappAttachmentDrafts.sourceMessageId, sourceMessageId),
      ),
    );
}

export async function findWhatsAppTransactionsByReference(
  userId: string,
  reference: string,
) {
  const compactReference = reference.replaceAll("-", "").toLowerCase();
  if (!/^[a-f0-9]{8,32}$/.test(compactReference)) {
    return [];
  }

  const destinationAccounts = alias(financialAccounts, "destination_account");
  return db
    .select({
      id: transactions.id,
      type: transactions.type,
      amount: transactions.amount,
      description: transactions.description,
      occurredAt: transactions.occurredAt,
      accountId: transactions.accountId,
      accountName: financialAccounts.name,
      currency: financialAccounts.currency,
      destinationAccountId: transactions.destinationAccountId,
      destinationAccountName: destinationAccounts.name,
      categoryId: transactions.categoryId,
      categoryName: categories.name,
      budgetId: transactions.budgetId,
      budgetName: budgets.name,
      adjustmentDirection: transactions.adjustmentDirection,
      attachmentCount: sql<number>`(
        SELECT count(*)::int
        FROM ${transactionAttachments}
        WHERE ${transactionAttachments.userId} = ${transactions.userId}
          AND ${transactionAttachments.transactionId} = ${transactions.id}
      )`,
    })
    .from(transactions)
    .innerJoin(
      financialAccounts,
      and(
        eq(financialAccounts.userId, transactions.userId),
        eq(financialAccounts.id, transactions.accountId),
      ),
    )
    .leftJoin(
      destinationAccounts,
      and(
        eq(destinationAccounts.userId, transactions.userId),
        eq(destinationAccounts.id, transactions.destinationAccountId),
      ),
    )
    .leftJoin(
      categories,
      and(
        eq(categories.userId, transactions.userId),
        eq(categories.id, transactions.categoryId),
      ),
    )
    .leftJoin(
      budgets,
      and(
        eq(budgets.userId, transactions.userId),
        eq(budgets.id, transactions.budgetId),
      ),
    )
    .where(
      and(
        eq(transactions.userId, userId),
        sql`replace(${transactions.id}::text, '-', '') LIKE ${`${compactReference}%`}`,
      ),
    )
    .limit(2);
}

export async function findWhatsAppTransactionsByAmount(
  userId: string,
  type: "income" | "expense",
  amount: string,
  currency: string,
) {
  const destinationAccounts = alias(financialAccounts, "destination_account");
  return db
    .select({
      id: transactions.id,
      type: transactions.type,
      amount: transactions.amount,
      description: transactions.description,
      occurredAt: transactions.occurredAt,
      accountId: transactions.accountId,
      accountName: financialAccounts.name,
      currency: financialAccounts.currency,
      destinationAccountId: transactions.destinationAccountId,
      destinationAccountName: destinationAccounts.name,
      categoryId: transactions.categoryId,
      categoryName: categories.name,
      budgetId: transactions.budgetId,
      budgetName: budgets.name,
      adjustmentDirection: transactions.adjustmentDirection,
      attachmentCount: sql<number>`(
        SELECT count(*)::int
        FROM ${transactionAttachments}
        WHERE ${transactionAttachments.userId} = ${transactions.userId}
          AND ${transactionAttachments.transactionId} = ${transactions.id}
      )`,
    })
    .from(transactions)
    .innerJoin(
      financialAccounts,
      and(
        eq(financialAccounts.userId, transactions.userId),
        eq(financialAccounts.id, transactions.accountId),
      ),
    )
    .leftJoin(
      destinationAccounts,
      and(
        eq(destinationAccounts.userId, transactions.userId),
        eq(destinationAccounts.id, transactions.destinationAccountId),
      ),
    )
    .leftJoin(
      categories,
      and(
        eq(categories.userId, transactions.userId),
        eq(categories.id, transactions.categoryId),
      ),
    )
    .leftJoin(
      budgets,
      and(
        eq(budgets.userId, transactions.userId),
        eq(budgets.id, transactions.budgetId),
      ),
    )
    .where(
      and(
        eq(transactions.userId, userId),
        eq(transactions.type, type),
        eq(transactions.amount, amount),
        eq(financialAccounts.currency, currency),
      ),
    )
    .orderBy(desc(transactions.occurredAt), desc(transactions.id))
    .limit(10);
}

export async function getWhatsAppPendingActionBySource(
  userId: string,
  senderId: string,
  sourceMessageId: string,
) {
  const [pending] = await db
    .select({
      action: whatsappPendingActions.payload,
      status: whatsappPendingActions.status,
      expiresAt: whatsappPendingActions.expiresAt,
    })
    .from(whatsappPendingActions)
    .where(
      and(
        eq(whatsappPendingActions.userId, userId),
        eq(whatsappPendingActions.senderId, senderId),
        eq(whatsappPendingActions.sourceMessageId, sourceMessageId),
      ),
    )
    .limit(1);

  return pending ?? null;
}

export async function getWhatsAppPendingActionByCode(
  senderId: string,
  code: string,
) {
  const [pending] = await db
    .select({
      userId: whatsappPendingActions.userId,
      action: whatsappPendingActions.payload,
      status: whatsappPendingActions.status,
      expiresAt: whatsappPendingActions.expiresAt,
    })
    .from(whatsappPendingActions)
    .where(
      and(
        eq(whatsappPendingActions.senderId, senderId),
        eq(
          whatsappPendingActions.confirmationCodeHash,
          hashWhatsAppToken(code),
        ),
      ),
    )
    .limit(1);

  return pending ?? null;
}

export async function createWhatsAppPendingAction(
  userId: string,
  senderId: string,
  sourceMessageId: string,
  confirmationCode: string,
  action: WhatsAppPendingActionPayload,
) {
  const expiresAt = new Date(Date.now() + CONFIRMATION_CODE_TTL_MS);
  await db
    .update(whatsappPendingActions)
    .set({ status: "expired" })
    .where(
      and(
        eq(whatsappPendingActions.senderId, senderId),
        eq(whatsappPendingActions.status, "pending"),
        lt(whatsappPendingActions.expiresAt, new Date()),
      ),
    );

  const [created] = await db
    .insert(whatsappPendingActions)
    .values({
      userId,
      senderId,
      sourceMessageId,
      confirmationCodeHash: hashWhatsAppToken(confirmationCode),
      actionType: action.kind,
      payload: action,
      expiresAt,
    })
    .onConflictDoNothing({
      target: whatsappPendingActions.sourceMessageId,
    })
    .returning({ id: whatsappPendingActions.id });

  if (created) {
    return { action, status: "created" as const };
  }

  const existing = await getWhatsAppPendingActionBySource(
    userId,
    senderId,
    sourceMessageId,
  );
  if (!existing) {
    return { action, status: "expired" as const };
  }

  if (existing.status === "confirmed") {
    return { action: existing.action, status: "confirmed" as const };
  }

  return existing.status === "pending" && existing.expiresAt > new Date()
    ? { action: existing.action, status: "pending" as const }
    : { action: existing.action, status: "expired" as const };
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

export async function cancelWhatsAppPendingAction(
  senderId: string,
  code: string,
): Promise<"cancelled" | "already-confirmed" | "invalid" | "not-found"> {
  const confirmationCodeHash = hashWhatsAppToken(code);
  const [cancelled] = await db
    .update(whatsappPendingActions)
    .set({ status: "cancelled" })
    .where(
      and(
        eq(whatsappPendingActions.senderId, senderId),
        eq(whatsappPendingActions.confirmationCodeHash, confirmationCodeHash),
        eq(whatsappPendingActions.status, "pending"),
        gt(whatsappPendingActions.expiresAt, new Date()),
      ),
    )
    .returning({ id: whatsappPendingActions.id });

  if (cancelled) {
    return "cancelled";
  }

  const [existing] = await db
    .select({ status: whatsappPendingActions.status })
    .from(whatsappPendingActions)
    .where(
      and(
        eq(whatsappPendingActions.senderId, senderId),
        eq(whatsappPendingActions.confirmationCodeHash, confirmationCodeHash),
      ),
    )
    .limit(1);

  if (!existing) {
    return "not-found";
  }
  return existing.status === "confirmed" ? "already-confirmed" : "invalid";
}

async function executeWhatsAppPendingAction(
  pendingId: string,
  senderId: string,
  confirmationMessageId: string,
  action: WhatsAppPendingActionPayload,
  attachmentUpload?: {
    storageKey: string;
    fileName: string;
    mimeType: string;
    fileSize: number;
  },
) {
  const candidate = sql`
    candidate AS MATERIALIZED (
      SELECT id, user_id, action_type, payload
      FROM whatsapp_pending_actions
      WHERE id = ${pendingId}
        AND sender_id = ${senderId}
        AND status = 'pending'
        AND expires_at > now()
      FOR UPDATE
    )
  `;

  if (action.kind === "transaction-create") {
    return db.execute(sql`
      WITH ${candidate},
      proposed_accounts AS MATERIALIZED (
        SELECT
          c.id AS pending_id,
          proposed.id,
          proposed.name,
          proposed.type,
          proposed.currency
        FROM candidate c
        CROSS JOIN LATERAL jsonb_to_recordset(
          COALESCE(c.payload->'accountsToCreate', '[]'::jsonb)
        ) AS proposed(
          id uuid,
          name text,
          type text,
          currency text
        )
      ),
      created_accounts AS (
        INSERT INTO financial_accounts (
          id, user_id, name, type, initial_balance, currency
        )
        SELECT
          proposal.id,
          c.user_id,
          proposal.name,
          proposal.type,
          0,
          proposal.currency
        FROM candidate c
        JOIN proposed_accounts proposal ON proposal.pending_id = c.id
        WHERE c.action_type = 'transaction-create'
          AND c.payload->'input'->>'type' IN (
            'income', 'expense', 'transfer', 'adjustment'
          )
          AND (
            c.payload->'input'->>'type' NOT IN ('income', 'expense')
            OR EXISTS (
              SELECT 1
              FROM categories category
              WHERE category.user_id = c.user_id
                AND category.id = (c.payload->'input'->>'categoryId')::uuid
                AND category.type = c.payload->'input'->>'type'
                AND category.is_archived = false
            )
          )
          AND (
            c.payload->'input'->>'type' <> 'transfer'
            OR (
              (c.payload->'input'->>'accountId')::uuid <>
                (c.payload->'input'->>'destinationAccountId')::uuid
              AND COALESCE(
                (
                  SELECT source.currency
                  FROM financial_accounts source
                  WHERE source.user_id = c.user_id
                    AND source.id = (c.payload->'input'->>'accountId')::uuid
                    AND source.is_archived = false
                  LIMIT 1
                ),
                (
                  SELECT source.currency
                  FROM proposed_accounts source
                  WHERE source.pending_id = c.id
                    AND source.id = (c.payload->'input'->>'accountId')::uuid
                  LIMIT 1
                )
              ) = COALESCE(
                (
                  SELECT destination.currency
                  FROM financial_accounts destination
                  WHERE destination.user_id = c.user_id
                    AND destination.id = (c.payload->'input'->>'destinationAccountId')::uuid
                    AND destination.is_archived = false
                  LIMIT 1
                ),
                (
                  SELECT destination.currency
                  FROM proposed_accounts destination
                  WHERE destination.pending_id = c.id
                    AND destination.id = (c.payload->'input'->>'destinationAccountId')::uuid
                  LIMIT 1
                )
              )
            )
          )
        RETURNING id, user_id, currency, is_archived
      ),
      accounts AS MATERIALIZED (
        SELECT id, user_id, currency, is_archived
        FROM financial_accounts
        UNION ALL
        SELECT id, user_id, currency, is_archived
        FROM created_accounts
      ),
      mutation AS (
        INSERT INTO transactions (
          id, user_id, account_id, destination_account_id, category_id, budget_id,
          type, amount, adjustment_direction, description, occurred_at
        )
        SELECT
          (c.payload->>'recordId')::uuid,
          c.user_id,
          (c.payload->'input'->>'accountId')::uuid,
          NULLIF(c.payload->'input'->>'destinationAccountId', '')::uuid,
          NULLIF(c.payload->'input'->>'categoryId', '')::uuid,
          NULLIF(c.payload->'input'->>'budgetId', '')::uuid,
          c.payload->'input'->>'type',
          (c.payload->'input'->>'amount')::numeric,
          NULLIF(c.payload->'input'->>'adjustmentDirection', ''),
          NULLIF(c.payload->'input'->>'description', ''),
          (c.payload->'input'->>'occurredAt')::timestamptz
        FROM candidate c
        WHERE c.action_type = 'transaction-create'
          AND EXISTS (
            SELECT 1
            FROM accounts source
            WHERE source.user_id = c.user_id
              AND source.id = (c.payload->'input'->>'accountId')::uuid
              AND source.is_archived = false
          )
          AND (
            c.payload->'input'->>'type' NOT IN ('income', 'expense')
            OR EXISTS (
              SELECT 1
              FROM categories category
              WHERE category.user_id = c.user_id
                AND category.id = (c.payload->'input'->>'categoryId')::uuid
                AND category.type = c.payload->'input'->>'type'
                AND category.is_archived = false
            )
          )
          AND (
            c.payload->'input'->>'type' <> 'transfer'
            OR EXISTS (
              SELECT 1
              FROM accounts source
              JOIN accounts destination
                ON destination.user_id = source.user_id
              WHERE source.user_id = c.user_id
                AND source.id = (c.payload->'input'->>'accountId')::uuid
                AND destination.id = (c.payload->'input'->>'destinationAccountId')::uuid
                AND source.id <> destination.id
                AND source.is_archived = false
                AND destination.is_archived = false
                AND source.currency = destination.currency
            )
          )
          AND (
            NULLIF(c.payload->'input'->>'budgetId', '') IS NULL
            OR (
              c.payload->'input'->>'type' = 'expense'
              AND EXISTS (
                SELECT 1
                FROM budgets budget
                JOIN accounts source
                  ON source.user_id = budget.user_id
                WHERE budget.user_id = c.user_id
                  AND budget.id = NULLIF(c.payload->'input'->>'budgetId', '')::uuid
                  AND budget.budget_type = 'transaction'
                  AND budget.currency = source.currency
                  AND source.id = (c.payload->'input'->>'accountId')::uuid
                  AND (c.payload->'input'->>'occurredAt')::timestamptz >=
                    (budget.period_start::timestamp AT TIME ZONE 'UTC')
                  AND (c.payload->'input'->>'occurredAt')::timestamptz <
                    ((budget.period_end + 1)::timestamp AT TIME ZONE 'UTC')
              )
            )
          )
        RETURNING id::text AS target_id
      ),
      completed AS (
        UPDATE whatsapp_pending_actions pending
        SET status = 'confirmed',
            confirmation_message_id = ${confirmationMessageId}
        FROM candidate c, mutation
        WHERE pending.id = c.id
        RETURNING pending.id
      )
      SELECT id FROM completed
    `);
  }

  if (action.kind === "transaction-update") {
    if (action.attachmentAddition) {
      if (!attachmentUpload) {
        throw new Error("WhatsApp attachment addition is missing its upload.");
      }

      return db.execute(sql`
        WITH ${candidate},
        transaction_target AS MATERIALIZED (
          SELECT target.id, target.user_id
          FROM transactions target
          JOIN candidate c ON target.user_id = c.user_id
          WHERE c.action_type = 'transaction-update'
            AND target.id = (c.payload->>'transactionId')::uuid
          FOR UPDATE OF target
        ),
        attachment_total AS MATERIALIZED (
          SELECT count(*)::int AS count
          FROM transaction_attachments attachment
          JOIN transaction_target target
            ON attachment.user_id = target.user_id
           AND attachment.transaction_id = target.id
        ),
        attachment_mutation AS (
          INSERT INTO transaction_attachments (
            user_id, transaction_id, storage_key, file_name, mime_type, file_size
          )
          SELECT
            target.user_id,
            target.id,
            ${attachmentUpload.storageKey},
            ${attachmentUpload.fileName},
            ${attachmentUpload.mimeType},
            ${attachmentUpload.fileSize}
          FROM transaction_target target
          CROSS JOIN attachment_total total
          WHERE total.count < 3
          RETURNING id
        ),
        completed AS (
          UPDATE whatsapp_pending_actions pending
          SET status = 'confirmed',
              confirmation_message_id = ${confirmationMessageId}
          FROM candidate c, attachment_mutation
          WHERE pending.id = c.id
          RETURNING pending.id
        )
        SELECT id FROM completed
      `);
    }

    if (action.attachmentReplacement) {
      if (!attachmentUpload) {
        throw new Error(
          "WhatsApp attachment replacement is missing its upload.",
        );
      }

      return db.execute(sql`
        WITH ${candidate},
        transaction_target AS MATERIALIZED (
          SELECT target.id
          FROM transactions target
          JOIN candidate c ON target.user_id = c.user_id
          WHERE c.action_type = 'transaction-update'
            AND target.id = (c.payload->>'transactionId')::uuid
          FOR UPDATE OF target
        ),
        attachment_target AS MATERIALIZED (
          SELECT
            attachment.id,
            attachment.user_id,
            attachment.transaction_id
          FROM transaction_attachments attachment
          JOIN candidate c
            ON c.action_type = 'transaction-update'
           AND c.payload ? 'attachmentReplacement'
          JOIN transaction_target transaction_row
            ON attachment.transaction_id = transaction_row.id
          WHERE attachment.id = (c.payload->'attachmentReplacement'->>'attachmentId')::uuid
            AND attachment.user_id = c.user_id
            AND attachment.storage_key = c.payload->'attachmentReplacement'->>'previousStorageKey'
            AND attachment.mime_type LIKE 'image/%'
          FOR UPDATE OF attachment
        ),
        deleted_attachment AS (
          DELETE FROM transaction_attachments attachment
          USING attachment_target existing
          WHERE attachment.id = existing.id
          RETURNING attachment.user_id, attachment.transaction_id
        ),
        attachment_mutation AS (
          INSERT INTO transaction_attachments (
            user_id, transaction_id, storage_key, file_name, mime_type, file_size
          )
          SELECT
            existing.user_id,
            existing.transaction_id,
            ${attachmentUpload.storageKey},
            ${attachmentUpload.fileName},
            ${attachmentUpload.mimeType},
            ${attachmentUpload.fileSize}
          FROM deleted_attachment existing
          RETURNING id
        ),
        completed AS (
          UPDATE whatsapp_pending_actions pending
          SET status = 'confirmed',
              confirmation_message_id = ${confirmationMessageId}
          FROM candidate c, transaction_target, attachment_mutation
          WHERE pending.id = c.id
          RETURNING pending.id
        )
        SELECT id FROM completed
      `);
    }

    return db.execute(sql`
      WITH ${candidate},
      mutation AS (
        UPDATE transactions target
        SET account_id = (c.payload->'input'->>'accountId')::uuid,
            destination_account_id = NULLIF(c.payload->'input'->>'destinationAccountId', '')::uuid,
            category_id = NULLIF(c.payload->'input'->>'categoryId', '')::uuid,
            budget_id = NULLIF(c.payload->'input'->>'budgetId', '')::uuid,
            type = c.payload->'input'->>'type',
            amount = (c.payload->'input'->>'amount')::numeric,
            adjustment_direction = NULLIF(c.payload->'input'->>'adjustmentDirection', ''),
            description = NULLIF(c.payload->'input'->>'description', ''),
            occurred_at = (c.payload->'input'->>'occurredAt')::timestamptz,
            updated_at = now()
        FROM candidate c
        WHERE c.action_type = 'transaction-update'
          AND target.id = (c.payload->>'transactionId')::uuid
          AND target.user_id = c.user_id
          AND EXISTS (
            SELECT 1
            FROM financial_accounts source
            WHERE source.user_id = c.user_id
              AND source.id = (c.payload->'input'->>'accountId')::uuid
              AND source.is_archived = false
          )
          AND (
            c.payload->'input'->>'type' NOT IN ('income', 'expense')
            OR EXISTS (
              SELECT 1
              FROM categories category
              WHERE category.user_id = c.user_id
                AND category.id = (c.payload->'input'->>'categoryId')::uuid
                AND category.type = c.payload->'input'->>'type'
                AND category.is_archived = false
            )
          )
          AND (
            c.payload->'input'->>'type' <> 'transfer'
            OR EXISTS (
              SELECT 1
              FROM financial_accounts source
              JOIN financial_accounts destination
                ON destination.user_id = source.user_id
              WHERE source.user_id = c.user_id
                AND source.id = (c.payload->'input'->>'accountId')::uuid
                AND destination.id = (c.payload->'input'->>'destinationAccountId')::uuid
                AND source.id <> destination.id
                AND source.is_archived = false
                AND destination.is_archived = false
                AND source.currency = destination.currency
            )
          )
          AND (
            NULLIF(c.payload->'input'->>'budgetId', '') IS NULL
            OR (
              c.payload->'input'->>'type' = 'expense'
              AND EXISTS (
                SELECT 1
                FROM budgets budget
                JOIN financial_accounts source
                  ON source.user_id = budget.user_id
                WHERE budget.user_id = c.user_id
                  AND budget.id = NULLIF(c.payload->'input'->>'budgetId', '')::uuid
                  AND budget.budget_type = 'transaction'
                  AND budget.currency = source.currency
                  AND source.id = (c.payload->'input'->>'accountId')::uuid
                  AND (c.payload->'input'->>'occurredAt')::timestamptz >=
                    (budget.period_start::timestamp AT TIME ZONE 'UTC')
                  AND (c.payload->'input'->>'occurredAt')::timestamptz <
                    ((budget.period_end + 1)::timestamp AT TIME ZONE 'UTC')
              )
            )
          )
        RETURNING target.id::text AS target_id
      ),
      completed AS (
        UPDATE whatsapp_pending_actions pending
        SET status = 'confirmed',
            confirmation_message_id = ${confirmationMessageId}
        FROM candidate c, mutation
        WHERE pending.id = c.id
        RETURNING pending.id
      )
      SELECT id FROM completed
    `);
  }

  if (action.kind === "transaction-delete") {
    return db.execute(sql`
      WITH ${candidate},
      mutation AS (
        DELETE FROM transactions target
        USING candidate c
        WHERE c.action_type = 'transaction-delete'
          AND target.id = (c.payload->>'transactionId')::uuid
          AND target.user_id = c.user_id
        RETURNING target.id::text AS target_id
      ),
      completed AS (
        UPDATE whatsapp_pending_actions pending
        SET status = 'confirmed',
            confirmation_message_id = ${confirmationMessageId}
        FROM candidate c, mutation
        WHERE pending.id = c.id
        RETURNING pending.id
      )
      SELECT id FROM completed
    `);
  }

  if (action.kind === "budget-create") {
    return db.execute(sql`
      WITH ${candidate},
      mutation AS (
        INSERT INTO budgets (
          id, user_id, budget_type, category_id, name, amount, currency,
          period_start, period_end
        )
        SELECT
          (c.payload->>'recordId')::uuid,
          c.user_id,
          c.payload->'input'->>'budgetType',
          NULLIF(c.payload->'input'->>'categoryId', '')::uuid,
          c.payload->'input'->>'name',
          (c.payload->'input'->>'amount')::numeric,
          c.payload->'input'->>'currency',
          (c.payload->'input'->>'periodStart')::date,
          (c.payload->'input'->>'periodEnd')::date
        FROM candidate c
        WHERE c.action_type = 'budget-create'
          AND (
            (
              c.payload->'input'->>'budgetType' = 'category'
              AND EXISTS (
                SELECT 1
                FROM categories category
                WHERE category.user_id = c.user_id
                  AND category.id = NULLIF(c.payload->'input'->>'categoryId', '')::uuid
                  AND category.type = 'expense'
                  AND category.is_archived = false
              )
            )
            OR (
              c.payload->'input'->>'budgetType' = 'transaction'
              AND NULLIF(c.payload->'input'->>'categoryId', '') IS NULL
            )
          )
        RETURNING id::text AS target_id
      ),
      completed AS (
        UPDATE whatsapp_pending_actions pending
        SET status = 'confirmed',
            confirmation_message_id = ${confirmationMessageId}
        FROM candidate c, mutation
        WHERE pending.id = c.id
        RETURNING pending.id
      )
      SELECT id FROM completed
    `);
  }

  if (action.kind === "budget-update") {
    return db.execute(sql`
      WITH ${candidate},
      mutation AS (
        UPDATE budgets target
        SET budget_type = c.payload->'input'->>'budgetType',
            category_id = NULLIF(c.payload->'input'->>'categoryId', '')::uuid,
            name = c.payload->'input'->>'name',
            amount = (c.payload->'input'->>'amount')::numeric,
            currency = c.payload->'input'->>'currency',
            period_start = (c.payload->'input'->>'periodStart')::date,
            period_end = (c.payload->'input'->>'periodEnd')::date,
            updated_at = now()
        FROM candidate c
        WHERE c.action_type = 'budget-update'
          AND target.id = (c.payload->>'budgetId')::uuid
          AND target.user_id = c.user_id
          AND (
            (
              c.payload->'input'->>'budgetType' = 'category'
              AND NULLIF(c.payload->'input'->>'categoryId', '') IS NOT NULL
              AND EXISTS (
                SELECT 1
                FROM categories category
                WHERE category.user_id = c.user_id
                  AND category.id = NULLIF(c.payload->'input'->>'categoryId', '')::uuid
                  AND category.type = 'expense'
                  AND category.is_archived = false
              )
              AND NOT EXISTS (
                SELECT 1 FROM transactions linked
                WHERE linked.user_id = c.user_id
                  AND linked.budget_id = target.id
              )
            )
            OR (
              c.payload->'input'->>'budgetType' = 'transaction'
              AND NULLIF(c.payload->'input'->>'categoryId', '') IS NULL
              AND NOT EXISTS (
                SELECT 1
                FROM transactions linked
                JOIN financial_accounts account
                  ON account.user_id = linked.user_id
                 AND account.id = linked.account_id
                WHERE linked.user_id = c.user_id
                  AND linked.budget_id = target.id
                  AND (
                    account.currency <> c.payload->'input'->>'currency'
                    OR linked.occurred_at < (
                      (c.payload->'input'->>'periodStart')::date::timestamp
                      AT TIME ZONE 'UTC'
                    )
                    OR linked.occurred_at >= (
                      ((c.payload->'input'->>'periodEnd')::date + 1)::timestamp
                      AT TIME ZONE 'UTC'
                    )
                  )
              )
            )
          )
        RETURNING target.id::text AS target_id
      ),
      completed AS (
        UPDATE whatsapp_pending_actions pending
        SET status = 'confirmed',
            confirmation_message_id = ${confirmationMessageId}
        FROM candidate c, mutation
        WHERE pending.id = c.id
        RETURNING pending.id
      )
      SELECT id FROM completed
    `);
  }

  return db.execute(sql`
    WITH ${candidate},
    unlinked AS (
      UPDATE transactions target
      SET budget_id = NULL
      FROM candidate c
      WHERE c.action_type = 'budget-delete'
        AND target.user_id = c.user_id
        AND target.budget_id = (c.payload->>'budgetId')::uuid
      RETURNING target.id
    ),
    mutation AS (
      DELETE FROM budgets target
      USING candidate c
      WHERE c.action_type = 'budget-delete'
        AND target.id = (c.payload->>'budgetId')::uuid
        AND target.user_id = c.user_id
        AND (SELECT count(*) FROM unlinked) >= 0
      RETURNING target.id::text AS target_id
    ),
    completed AS (
      UPDATE whatsapp_pending_actions pending
      SET status = 'confirmed',
          confirmation_message_id = ${confirmationMessageId}
      FROM candidate c, mutation
      WHERE pending.id = c.id
      RETURNING pending.id
    )
    SELECT id FROM completed
  `);
}

export async function confirmWhatsAppPendingAction(
  senderId: string,
  code: string,
  confirmationMessageId: string,
  attachmentUpload?: {
    storageKey: string;
    fileName: string;
    mimeType: string;
    fileSize: number;
  },
): Promise<
  "confirmed" | "already-confirmed" | "expired" | "invalid" | "not-found" | "stale"
> {
  const confirmationCodeHash = hashWhatsAppToken(code);
  const [pending] = await db
    .select()
    .from(whatsappPendingActions)
    .where(
      and(
        eq(whatsappPendingActions.senderId, senderId),
        eq(whatsappPendingActions.confirmationCodeHash, confirmationCodeHash),
      ),
    )
    .limit(1);

  if (!pending) {
    return "not-found";
  }
  if (pending.status === "confirmed") {
    return "already-confirmed";
  }
  if (pending.status !== "pending" || pending.expiresAt <= new Date()) {
    return "expired";
  }
  if (pending.actionType !== pending.payload.kind) {
    throw new Error("WhatsApp pending action type does not match its payload.");
  }

  if (
    pending.payload.kind === "transaction-create" ||
    (pending.payload.kind === "transaction-update" &&
      !pending.payload.attachmentReplacement &&
      !pending.payload.attachmentAddition)
  ) {
    const { input } = pending.payload;
    const accountCreation =
      pending.payload.kind === "transaction-create" &&
      Boolean(pending.payload.accountsToCreate?.length);
    if (!accountCreation) {
      await validateTransaction(pending.userId, {
        ...input,
        occurredAt: new Date(input.occurredAt),
      });
    }
  }

  const result = await executeWhatsAppPendingAction(
    pending.id,
    senderId,
    confirmationMessageId,
    pending.payload,
    pending.payload.kind === "transaction-update" &&
      (pending.payload.attachmentReplacement ||
        pending.payload.attachmentAddition)
      ? attachmentUpload
      : undefined,
  );

  if (result.rows.length) {
    return "confirmed";
  }

  const [latest] = await db
    .select({
      status: whatsappPendingActions.status,
      expiresAt: whatsappPendingActions.expiresAt,
    })
    .from(whatsappPendingActions)
    .where(eq(whatsappPendingActions.id, pending.id))
    .limit(1);

  if (latest?.status === "confirmed") {
    return "already-confirmed";
  }
  return latest?.expiresAt && latest.expiresAt <= new Date()
    ? "expired"
    : "stale";
}
