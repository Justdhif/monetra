import "server-only";

import {
  and,
  count,
  desc,
  eq,
  gte,
  ilike,
  inArray,
  lt,
  or,
  sql,
} from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import {
  budgets,
  type BudgetType,
} from "@/infrastructure/database/schema/budget.schema";
import { db } from "@/infrastructure/database/client";
import { categories } from "@/infrastructure/database/schema/category.schema";
import { financialAccounts } from "@/infrastructure/database/schema/financial_account.schema";
import { transactions } from "@/infrastructure/database/schema/transaction.schema";
import { transactionAttachments } from "@/infrastructure/database/schema/transaction_attachment.schema";
import { userProfiles } from "@/infrastructure/database/schema/user_profile.schema";

const defaultCategories = [
  { name: "Salary", type: "income" },
  { name: "Freelance", type: "income" },
  { name: "Business", type: "income" },
  { name: "Gift", type: "income" },
  { name: "Investment Return", type: "income" },
  { name: "Other Income", type: "income" },
  { name: "Food", type: "expense" },
  { name: "Transportation", type: "expense" },
  { name: "Shopping", type: "expense" },
  { name: "Bills", type: "expense" },
  { name: "Entertainment", type: "expense" },
  { name: "Education", type: "expense" },
  { name: "Health", type: "expense" },
  { name: "Subscription", type: "expense" },
  { name: "Personal Care", type: "expense" },
  { name: "Other Expense", type: "expense" },
] as const;

export type AccountType = "cash" | "bank" | "ewallet" | "savings" | "other";
export type TransactionType = "income" | "expense" | "transfer" | "adjustment";
export type AdjustmentDirection = "increase" | "decrease";

export interface AccountInput {
  name: string;
  type: AccountType;
  initialBalance: string;
  currency: string;
}

export interface TransactionInput {
  type: TransactionType;
  amount: string;
  accountId: string;
  destinationAccountId?: string;
  categoryId?: string;
  budgetId?: string;
  adjustmentDirection?: AdjustmentDirection;
  description?: string;
  occurredAt: Date;
}

export interface BudgetInput {
  budgetType: BudgetType;
  categoryId?: string;
  name: string;
  amount: string;
  currency: string;
  periodStart: string;
  periodEnd: string;
}

export class FinanceInputError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "FinanceInputError";
  }
}

async function seedDefaultCategories(userId: string) {
  await db
    .insert(categories)
    .values(
      defaultCategories.map((category) => ({
        userId,
        name: category.name,
        type: category.type,
        isSystem: true,
      })),
    )
    .onConflictDoNothing();
}

export async function createAccount(userId: string, input: AccountInput) {
  await seedDefaultCategories(userId);

  const [account] = await db
    .insert(financialAccounts)
    .values({
      userId,
      name: input.name,
      type: input.type,
      initialBalance: input.initialBalance,
      currency: input.currency,
    })
    .returning();

  return account;
}

export async function updateAccount(
  userId: string,
  accountId: string,
  input: AccountInput,
) {
  const [existing] = await db
    .select({
      id: financialAccounts.id,
      currency: financialAccounts.currency,
      initialBalance: financialAccounts.initialBalance,
    })
    .from(financialAccounts)
    .where(
      and(
        eq(financialAccounts.id, accountId),
        eq(financialAccounts.userId, userId),
        eq(financialAccounts.isArchived, false),
      ),
    )
    .limit(1);

  if (!existing) {
    throw new FinanceInputError("Account was not found or is archived.");
  }

  if (
    existing.currency !== input.currency ||
    normalizeMoney(existing.initialBalance) !==
      normalizeMoney(input.initialBalance)
  ) {
    const [existingTransaction] = await db
      .select({ id: transactions.id })
      .from(transactions)
      .where(
        and(
          eq(transactions.userId, userId),
          or(
            eq(transactions.accountId, accountId),
            eq(transactions.destinationAccountId, accountId),
          ),
        ),
      )
      .limit(1);

    if (existingTransaction) {
      throw new FinanceInputError(
        "Currency and initial balance cannot be changed after an account has transaction history. Record an adjustment instead.",
      );
    }
  }

  function normalizeMoney(value: string) {
    const negative = value.startsWith("-");
    const unsignedValue = negative ? value.slice(1) : value;
    const [whole = "0", fraction = ""] = unsignedValue.split(".");
    const normalizedWhole = whole.replace(/^0+(?=\d)/, "") || "0";
    const normalizedFraction = fraction.replace(/0+$/, "");
    const normalized = normalizedFraction
      ? `${normalizedWhole}.${normalizedFraction}`
      : normalizedWhole;

    return negative && normalized !== "0" ? `-${normalized}` : normalized;
  }

  await db
    .update(financialAccounts)
    .set({
      name: input.name,
      type: input.type,
      initialBalance: input.initialBalance,
      currency: input.currency,
    })
    .where(
      and(
        eq(financialAccounts.id, accountId),
        eq(financialAccounts.userId, userId),
      ),
    );
}

export async function archiveAccount(userId: string, accountId: string) {
  const [account] = await db
    .update(financialAccounts)
    .set({ isArchived: true, archivedAt: new Date() })
    .where(
      and(
        eq(financialAccounts.id, accountId),
        eq(financialAccounts.userId, userId),
        eq(financialAccounts.isArchived, false),
      ),
    )
    .returning({ id: financialAccounts.id });

  if (!account) {
    throw new FinanceInputError(
      "Account was not found or is already archived.",
    );
  }
}

export async function restoreAccount(userId: string, accountId: string) {
  const [account] = await db
    .update(financialAccounts)
    .set({ isArchived: false, archivedAt: null })
    .where(
      and(
        eq(financialAccounts.id, accountId),
        eq(financialAccounts.userId, userId),
        eq(financialAccounts.isArchived, true),
      ),
    )
    .returning({ id: financialAccounts.id });

  if (!account) {
    throw new FinanceInputError("Account was not found or is already active.");
  }
}

export async function createTransaction(
  userId: string,
  input: TransactionInput,
) {
  const categoryId = await validateTransaction(userId, input);

  const [transaction] = await db
    .insert(transactions)
    .values({
      userId,
      accountId: input.accountId,
      destinationAccountId: input.destinationAccountId ?? null,
      categoryId,
      budgetId: input.budgetId || null,
      type: input.type,
      amount: input.amount,
      adjustmentDirection: input.adjustmentDirection ?? null,
      description: input.description || null,
      occurredAt: input.occurredAt,
    })
    .returning({ id: transactions.id });

  return transaction;
}

export async function validateTransaction(
  userId: string,
  input: TransactionInput,
) {
  if (
    input.type === "transfer" &&
    (!input.destinationAccountId ||
      input.destinationAccountId === input.accountId ||
      input.categoryId ||
      input.adjustmentDirection)
  ) {
    throw new FinanceInputError(
      "Transfers require different source and destination accounts and cannot have a category.",
    );
  }
  if (input.type !== "transfer" && input.destinationAccountId) {
    throw new FinanceInputError(
      "Only transfers can have a destination account.",
    );
  }
  if (
    (input.type === "income" || input.type === "expense") &&
    (!input.categoryId || input.adjustmentDirection)
  ) {
    throw new FinanceInputError(
      "Income and expenses require a matching category and cannot have an adjustment direction.",
    );
  }
  if (
    input.type === "adjustment" &&
    (input.categoryId || !input.adjustmentDirection)
  ) {
    throw new FinanceInputError(
      "Adjustments require a direction and cannot have a category.",
    );
  }
  if (input.type !== "expense" && input.budgetId) {
    throw new FinanceInputError("Only expense transactions can use a budget.");
  }

  const accountIds = [
    input.accountId,
    ...(input.destinationAccountId ? [input.destinationAccountId] : []),
  ];
  const ownedAccounts = await db
    .select({
      id: financialAccounts.id,
      currency: financialAccounts.currency,
      isArchived: financialAccounts.isArchived,
    })
    .from(financialAccounts)
    .where(
      and(
        eq(financialAccounts.userId, userId),
        inArray(financialAccounts.id, accountIds),
      ),
    );

  if (
    ownedAccounts.length !== accountIds.length ||
    ownedAccounts.some((account) => account.isArchived)
  ) {
    throw new FinanceInputError(
      "Choose active accounts that belong to your profile.",
    );
  }

  const sourceAccount = ownedAccounts.find(
    (account) => account.id === input.accountId,
  );
  const destinationAccount = input.destinationAccountId
    ? ownedAccounts.find((account) => account.id === input.destinationAccountId)
    : undefined;

  if (
    input.type === "transfer" &&
    (!destinationAccount ||
      destinationAccount.id === input.accountId ||
      destinationAccount.currency !== sourceAccount?.currency)
  ) {
    throw new FinanceInputError(
      "Transfers require two different active accounts with the same currency.",
    );
  }

  let categoryId: string | null = null;
  if (input.type === "income" || input.type === "expense") {
    if (!input.categoryId) {
      throw new FinanceInputError("Choose a category for this transaction.");
    }

    const [category] = await db
      .select({ id: categories.id })
      .from(categories)
      .where(
        and(
          eq(categories.id, input.categoryId),
          eq(categories.userId, userId),
          eq(categories.type, input.type),
          eq(categories.isArchived, false),
        ),
      )
      .limit(1);

    if (!category) {
      throw new FinanceInputError(
        "Choose an active category that matches the transaction type.",
      );
    }

    categoryId = category.id;
  }

  if (input.type === "adjustment" && !input.adjustmentDirection) {
    throw new FinanceInputError("Choose an adjustment direction.");
  }

  if (input.budgetId) {
    const [budget] = await db
      .select({
        id: budgets.id,
        budgetType: budgets.budgetType,
        currency: budgets.currency,
        periodStart: budgets.periodStart,
        periodEnd: budgets.periodEnd,
      })
      .from(budgets)
      .where(and(eq(budgets.id, input.budgetId), eq(budgets.userId, userId)))
      .limit(1);
    const transactionDate = input.occurredAt.toISOString().slice(0, 10);

    if (
      !budget ||
      budget.budgetType !== "transaction" ||
      budget.currency !== sourceAccount?.currency ||
      transactionDate < budget.periodStart ||
      transactionDate > budget.periodEnd
    ) {
      throw new FinanceInputError(
        "Choose a transaction budget with a matching currency and date.",
      );
    }
  }

  return categoryId;
}

export async function updateTransaction(
  userId: string,
  transactionId: string,
  input: TransactionInput,
  attachmentChanges?: {
    additions: Array<{
      storageKey: string;
      fileName: string;
      mimeType: string;
      fileSize: number;
    }>;
    replacements: Array<{
      attachmentId: string;
      storageKey: string;
      fileName: string;
      mimeType: string;
      fileSize: number;
    }>;
    deletions: string[];
  },
): Promise<string[]> {
  const categoryId = await validateTransaction(userId, input);
  return db.transaction(async (tx) => {
    const [existing] = await tx
      .select({ id: transactions.id })
      .from(transactions)
      .where(
        and(eq(transactions.id, transactionId), eq(transactions.userId, userId)),
      )
      .for("update")
      .limit(1);

    if (!existing) {
      throw new FinanceInputError("Transaction was not found.");
    }

    const [updated] = await tx
      .update(transactions)
      .set({
        accountId: input.accountId,
        destinationAccountId: input.destinationAccountId ?? null,
        categoryId,
        budgetId: input.budgetId || null,
        type: input.type,
        amount: input.amount,
        adjustmentDirection: input.adjustmentDirection ?? null,
        description: input.description || null,
        occurredAt: input.occurredAt,
      })
      .where(
        and(eq(transactions.id, transactionId), eq(transactions.userId, userId)),
      )
      .returning({ id: transactions.id });

    if (!updated) {
      throw new FinanceInputError("Transaction could not be updated.");
    }
    if (!attachmentChanges) return [];

    const existingAttachments = await tx
      .select({
        id: transactionAttachments.id,
        storageKey: transactionAttachments.storageKey,
        mimeType: transactionAttachments.mimeType,
      })
      .from(transactionAttachments)
      .where(
        and(
          eq(transactionAttachments.userId, userId),
          eq(transactionAttachments.transactionId, transactionId),
        ),
      )
      .for("update");
    const attachmentsById = new Map(
      existingAttachments.map((attachment) => [attachment.id, attachment]),
    );
    const replacementIds = attachmentChanges.replacements.map(
      ({ attachmentId }) => attachmentId,
    );
    const requestedIds = [
      ...replacementIds,
      ...attachmentChanges.deletions,
    ];

    if (
      new Set(requestedIds).size !== requestedIds.length ||
      requestedIds.some((id) => !attachmentsById.has(id)) ||
      attachmentChanges.replacements.some(
        ({ attachmentId, mimeType }) =>
          !attachmentsById.get(attachmentId)?.mimeType.startsWith("image/") ||
          !mimeType.startsWith("image/"),
      )
    ) {
      throw new FinanceInputError(
        "One or more attachments changed. Refresh the transaction and try again.",
      );
    }

    const nextAttachmentCount =
      existingAttachments.length -
      attachmentChanges.deletions.length +
      attachmentChanges.additions.length;
    if (nextAttachmentCount > 3) {
      throw new FinanceInputError(
        "A transaction can have at most 3 attachments.",
      );
    }

    const changedIds = [...replacementIds, ...attachmentChanges.deletions];
    const previousStorageKeys: string[] = [];
    if (changedIds.length) {
      const deletedAttachments = await tx
        .delete(transactionAttachments)
        .where(
          and(
            eq(transactionAttachments.userId, userId),
            eq(transactionAttachments.transactionId, transactionId),
            inArray(transactionAttachments.id, changedIds),
          ),
        )
        .returning({ storageKey: transactionAttachments.storageKey });
      previousStorageKeys.push(
        ...deletedAttachments.map(({ storageKey }) => storageKey),
      );
    }

    const newAttachments = [
      ...attachmentChanges.additions,
      ...attachmentChanges.replacements.map(
        ({ storageKey, fileName, mimeType, fileSize }) => ({
          storageKey,
          fileName,
          mimeType,
          fileSize,
        }),
      ),
    ];
    if (newAttachments.length) {
      await tx.insert(transactionAttachments).values(
        newAttachments.map((attachment) => ({
          userId,
          transactionId,
          ...attachment,
        })),
      );
    }

    return previousStorageKeys;
  });
}

export async function deleteTransaction(userId: string, transactionId: string) {
  const [deleted] = await db
    .delete(transactions)
    .where(
      and(eq(transactions.id, transactionId), eq(transactions.userId, userId)),
    )
    .returning({ id: transactions.id });

  if (!deleted) {
    throw new FinanceInputError("Transaction was not found.");
  }
}

const signedBalanceChange = sql`
  CASE
    WHEN ${transactions.type} = 'income'
      AND ${transactions.accountId} = ${financialAccounts.id}
      THEN ${transactions.amount}
    WHEN ${transactions.type} = 'expense'
      AND ${transactions.accountId} = ${financialAccounts.id}
      THEN -${transactions.amount}
    WHEN ${transactions.type} = 'transfer'
      AND ${transactions.destinationAccountId} = ${financialAccounts.id}
      THEN ${transactions.amount}
    WHEN ${transactions.type} = 'transfer'
      AND ${transactions.accountId} = ${financialAccounts.id}
      THEN -${transactions.amount}
    WHEN ${transactions.type} = 'adjustment'
      AND ${transactions.accountId} = ${financialAccounts.id}
      AND ${transactions.adjustmentDirection} = 'increase'
      THEN ${transactions.amount}
    WHEN ${transactions.type} = 'adjustment'
      AND ${transactions.accountId} = ${financialAccounts.id}
      AND ${transactions.adjustmentDirection} = 'decrease'
      THEN -${transactions.amount}
    ELSE 0
  END
`;

export async function getAccounts(userId: string, includeArchived = false) {
  const conditions = [eq(financialAccounts.userId, userId)];
  if (!includeArchived) {
    conditions.push(eq(financialAccounts.isArchived, false));
  }

  return db
    .select({
      id: financialAccounts.id,
      name: financialAccounts.name,
      type: financialAccounts.type,
      currency: financialAccounts.currency,
      initialBalance: financialAccounts.initialBalance,
      isArchived: financialAccounts.isArchived,
      balance: sql<string>`(
        ${financialAccounts.initialBalance}
        + COALESCE(SUM(${signedBalanceChange}), 0)
      )::text`,
    })
    .from(financialAccounts)
    .leftJoin(
      transactions,
      and(
        eq(transactions.userId, financialAccounts.userId),
        or(
          eq(transactions.accountId, financialAccounts.id),
          eq(transactions.destinationAccountId, financialAccounts.id),
        ),
      ),
    )
    .where(and(...conditions))
    .groupBy(
      financialAccounts.id,
      financialAccounts.name,
      financialAccounts.type,
      financialAccounts.currency,
      financialAccounts.initialBalance,
      financialAccounts.isArchived,
    )
    .orderBy(financialAccounts.createdAt);
}

export async function getCategories(userId: string) {
  return db
    .select({
      id: categories.id,
      name: categories.name,
      type: categories.type,
    })
    .from(categories)
    .where(and(eq(categories.userId, userId), eq(categories.isArchived, false)))
    .orderBy(categories.type, categories.name);
}

export async function createCategory(
  userId: string,
  input: { name: string; type: "income" | "expense" },
) {
  const [category] = await db
    .insert(categories)
    .values({ userId, name: input.name, type: input.type })
    .onConflictDoNothing()
    .returning({ id: categories.id });

  if (!category) {
    throw new FinanceInputError("A category with this name already exists.");
  }
}

export async function archiveCategory(userId: string, categoryId: string) {
  const [category] = await db
    .update(categories)
    .set({ isArchived: true })
    .where(
      and(
        eq(categories.id, categoryId),
        eq(categories.userId, userId),
        eq(categories.isArchived, false),
        eq(categories.isSystem, false),
      ),
    )
    .returning({ id: categories.id });

  if (!category) {
    throw new FinanceInputError(
      "Category was not found or is already archived.",
    );
  }
}

export async function restoreCategory(userId: string, categoryId: string) {
  const [category] = await db
    .update(categories)
    .set({ isArchived: false })
    .where(
      and(
        eq(categories.id, categoryId),
        eq(categories.userId, userId),
        eq(categories.isArchived, true),
        eq(categories.isSystem, false),
      ),
    )
    .returning({ id: categories.id });

  if (!category) {
    throw new FinanceInputError("Category was not found or is already active.");
  }
}

export async function updateCategory(
  userId: string,
  categoryId: string,
  input: { name: string; type: "income" | "expense" },
) {
  const [existing] = await db
    .select({ type: categories.type })
    .from(categories)
    .where(
      and(
        eq(categories.id, categoryId),
        eq(categories.userId, userId),
        eq(categories.isArchived, false),
        eq(categories.isSystem, false),
      ),
    )
    .limit(1);

  if (!existing) {
    throw new FinanceInputError("Category was not found or cannot be edited.");
  }

  if (existing.type !== input.type) {
    const [existingTransaction] = await db
      .select({ id: transactions.id })
      .from(transactions)
      .where(
        and(
          eq(transactions.userId, userId),
          eq(transactions.categoryId, categoryId),
        ),
      )
      .limit(1);

    if (existingTransaction) {
      throw new FinanceInputError(
        "A category's type cannot change after it has transaction history.",
      );
    }
  }

  const [duplicate] = await db
    .select({ id: categories.id })
    .from(categories)
    .where(
      and(
        eq(categories.userId, userId),
        eq(categories.type, input.type),
        eq(categories.name, input.name),
        sql`${categories.id} <> ${categoryId}`,
      ),
    )
    .limit(1);

  if (duplicate) {
    throw new FinanceInputError("A category with this name already exists.");
  }

  const [category] = await db
    .update(categories)
    .set({ name: input.name, type: input.type })
    .where(
      and(
        eq(categories.id, categoryId),
        eq(categories.userId, userId),
        eq(categories.isArchived, false),
        eq(categories.isSystem, false),
      ),
    )
    .returning({ id: categories.id });

  if (!category) {
    throw new FinanceInputError("Category was not found or cannot be edited.");
  }
}

export async function getCategoriesIncludingArchived(userId: string) {
  return db
    .select({
      id: categories.id,
      name: categories.name,
      type: categories.type,
      isSystem: categories.isSystem,
      isArchived: categories.isArchived,
    })
    .from(categories)
    .where(eq(categories.userId, userId))
    .orderBy(categories.type, categories.name);
}

export async function createBudget(userId: string, input: BudgetInput) {
  if (input.budgetType === "category") {
    const [category] = await db
      .select({ id: categories.id })
      .from(categories)
      .where(
        and(
          input.categoryId ? eq(categories.id, input.categoryId) : undefined,
          eq(categories.userId, userId),
          eq(categories.type, "expense"),
          eq(categories.isArchived, false),
        ),
      )
      .limit(1);

    if (!category) {
      throw new FinanceInputError(
        "Choose an active expense category that belongs to your profile.",
      );
    }
  }

  await db.insert(budgets).values({
    userId,
    budgetType: input.budgetType,
    categoryId: input.budgetType === "category" ? input.categoryId : null,
    name: input.name,
    amount: input.amount,
    currency: input.currency,
    periodStart: input.periodStart,
    periodEnd: input.periodEnd,
  });
}

export async function updateBudget(
  userId: string,
  budgetId: string,
  input: BudgetInput,
) {
  if (input.budgetType === "category") {
    const [category] = await db
      .select({ id: categories.id })
      .from(categories)
      .where(
        and(
          input.categoryId ? eq(categories.id, input.categoryId) : undefined,
          eq(categories.userId, userId),
          eq(categories.type, "expense"),
          eq(categories.isArchived, false),
        ),
      )
      .limit(1);

    if (!category) {
      throw new FinanceInputError(
        "Choose an active expense category that belongs to your profile.",
      );
    }
  }

  if (input.budgetType === "transaction") {
    const [invalidLinkedTransaction] = await db
      .select({ id: transactions.id })
      .from(transactions)
      .innerJoin(
        financialAccounts,
        and(
          eq(financialAccounts.id, transactions.accountId),
          eq(financialAccounts.userId, transactions.userId),
        ),
      )
      .where(
        and(
          eq(transactions.userId, userId),
          eq(transactions.budgetId, budgetId),
          eq(transactions.type, "expense"),
          or(
            sql`${financialAccounts.currency} <> ${input.currency}`,
            lt(transactions.occurredAt, new Date(`${input.periodStart}T00:00:00Z`)),
            gte(
              transactions.occurredAt,
              new Date(
                new Date(`${input.periodEnd}T00:00:00Z`).getTime() +
                  24 * 60 * 60 * 1000,
              ),
            ),
          ),
        ),
      )
      .limit(1);

    if (invalidLinkedTransaction) {
      throw new FinanceInputError(
        "The budget period and currency must include all linked transactions.",
      );
    }
  }

  if (input.budgetType === "category") {
    const [linkedTransaction] = await db
      .select({ id: transactions.id })
      .from(transactions)
      .where(
        and(
          eq(transactions.userId, userId),
          eq(transactions.budgetId, budgetId),
        ),
      )
      .limit(1);
    if (linkedTransaction) {
      throw new FinanceInputError(
        "Unlink the transactions before changing this to a category budget.",
      );
    }
  }

  const [budget] = await db
    .update(budgets)
    .set({
      budgetType: input.budgetType,
      categoryId: input.budgetType === "category" ? input.categoryId : null,
      name: input.name,
      amount: input.amount,
      currency: input.currency,
      periodStart: input.periodStart,
      periodEnd: input.periodEnd,
    })
    .where(and(eq(budgets.id, budgetId), eq(budgets.userId, userId)))
    .returning({ id: budgets.id });

  if (!budget) throw new FinanceInputError("Budget was not found.");
}

export async function getBudgets(userId: string) {
  const usedAmount = sql`
    COALESCE(SUM(
      CASE
        WHEN ${transactions.type} = 'expense'
          AND ${financialAccounts.currency} = ${budgets.currency}
          AND ${transactions.occurredAt} >= (${budgets.periodStart}::timestamp AT TIME ZONE 'UTC')
          AND ${transactions.occurredAt} < ((${budgets.periodEnd}::date + 1)::timestamp AT TIME ZONE 'UTC')
          THEN ${transactions.amount}
        ELSE 0
      END
    ), 0)
  `;

  return db
    .select({
      id: budgets.id,
      budgetType: budgets.budgetType,
      name: budgets.name,
      amount: budgets.amount,
      currency: budgets.currency,
      periodStart: budgets.periodStart,
      periodEnd: budgets.periodEnd,
      categoryName: categories.name,
      categoryId: categories.id,
      used: sql<string>`(${usedAmount})::text`,
      remaining: sql<string>`(${budgets.amount} - ${usedAmount})::text`,
      progress: sql<string>`LEAST(100, ROUND(${usedAmount} * 100 / ${budgets.amount}))::text`,
      status: sql<string>`CASE
        WHEN ${usedAmount} >= ${budgets.amount} THEN 'exceeded'
        WHEN ${usedAmount} * 100 >= ${budgets.amount} * 80 THEN 'warning'
        ELSE 'safe'
      END`,
    })
    .from(budgets)
    .leftJoin(
      categories,
      and(
        eq(categories.id, budgets.categoryId),
        eq(categories.userId, budgets.userId),
      ),
    )
    .leftJoin(
      transactions,
      and(
        eq(transactions.userId, budgets.userId),
        eq(transactions.type, "expense"),
        or(
          and(
            eq(budgets.budgetType, "category"),
            eq(transactions.categoryId, budgets.categoryId),
          ),
          and(
            eq(budgets.budgetType, "transaction"),
            eq(transactions.budgetId, budgets.id),
          ),
        ),
      ),
    )
    .leftJoin(
      financialAccounts,
      and(
        eq(financialAccounts.id, transactions.accountId),
        eq(financialAccounts.userId, transactions.userId),
      ),
    )
    .where(eq(budgets.userId, userId))
    .groupBy(
      budgets.id,
      budgets.name,
      budgets.amount,
      budgets.currency,
      budgets.periodStart,
      budgets.periodEnd,
      budgets.budgetType,
      categories.name,
      categories.id,
    )
    .orderBy(desc(budgets.periodStart));
}

export async function deleteBudget(userId: string, budgetId: string) {
  const [deleted] = await db.transaction(async (tx) => {
    await tx
      .update(transactions)
      .set({ budgetId: null })
      .where(
        and(
          eq(transactions.userId, userId),
          eq(transactions.budgetId, budgetId),
        ),
      );

    return tx
      .delete(budgets)
      .where(and(eq(budgets.id, budgetId), eq(budgets.userId, userId)))
      .returning({ id: budgets.id });
  });

  if (!deleted) throw new FinanceInputError("Budget was not found.");
}

export async function getTransactions(
  userId: string,
  filters: {
    query?: string;
    type?: string;
    page?: number;
    start?: Date;
    end?: Date;
    accountId?: string;
    categoryId?: string;
    sort?: "newest" | "oldest" | "amount_desc" | "amount_asc";
  } = {},
) {
  const destinationAccounts = alias(financialAccounts, "destination_account");
  const conditions = [eq(transactions.userId, userId)];
  if (
    filters.type &&
    ["income", "expense", "transfer", "adjustment"].includes(filters.type)
  ) {
    conditions.push(eq(transactions.type, filters.type));
  }
  if (filters.start)
    conditions.push(gte(transactions.occurredAt, filters.start));
  if (filters.end) conditions.push(lt(transactions.occurredAt, filters.end));
  if (filters.accountId) {
    conditions.push(
      or(
        eq(transactions.accountId, filters.accountId),
        eq(transactions.destinationAccountId, filters.accountId),
      )!,
    );
  }
  if (filters.categoryId) {
    conditions.push(eq(transactions.categoryId, filters.categoryId));
  }
  const query = filters.query?.trim();
  if (query) {
    conditions.push(
      or(
        ilike(transactions.description, `%${query}%`),
        ilike(financialAccounts.name, `%${query}%`),
        ilike(destinationAccounts.name, `%${query}%`),
        ilike(categories.name, `%${query}%`),
      )!,
    );
  }

  const page = Math.max(1, filters.page ?? 1);
  return db
    .select({
      id: transactions.id,
      accountId: transactions.accountId,
      categoryId: transactions.categoryId,
      budgetId: transactions.budgetId,
      type: transactions.type,
      amount: transactions.amount,
      description: transactions.description,
      occurredAt: transactions.occurredAt,
      accountName: financialAccounts.name,
      destinationAccountName: destinationAccounts.name,
      destinationAccountId: transactions.destinationAccountId,
      categoryName: categories.name,
      currency: financialAccounts.currency,
      adjustmentDirection: transactions.adjustmentDirection,
    })
    .from(transactions)
    .innerJoin(
      financialAccounts,
      and(
        eq(financialAccounts.id, transactions.accountId),
        eq(financialAccounts.userId, transactions.userId),
      ),
    )
    .leftJoin(
      destinationAccounts,
      and(
        eq(destinationAccounts.id, transactions.destinationAccountId),
        eq(destinationAccounts.userId, transactions.userId),
      ),
    )
    .leftJoin(
      categories,
      and(
        eq(categories.id, transactions.categoryId),
        eq(categories.userId, transactions.userId),
      ),
    )
    .where(and(...conditions))
    .orderBy(
      filters.sort === "oldest"
        ? transactions.occurredAt
        : filters.sort === "amount_desc"
          ? desc(transactions.amount)
          : filters.sort === "amount_asc"
            ? transactions.amount
            : desc(transactions.occurredAt),
      desc(transactions.id),
    )
    .limit(50)
    .offset((page - 1) * 50);
}

export async function getTransactionCount(
  userId: string,
  filters: {
    query?: string;
    type?: string;
    amount?: string;
    currency?: string;
    start?: Date;
    end?: Date;
    accountId?: string;
    categoryId?: string;
  } = {},
) {
  const destinationAccounts = alias(financialAccounts, "destination_account");
  const conditions = [eq(transactions.userId, userId)];
  if (
    filters.type &&
    ["income", "expense", "transfer", "adjustment"].includes(filters.type)
  ) {
    conditions.push(eq(transactions.type, filters.type));
  }
  if (filters.amount) conditions.push(eq(transactions.amount, filters.amount));
  if (filters.currency) {
    conditions.push(eq(financialAccounts.currency, filters.currency));
  }
  if (filters.start)
    conditions.push(gte(transactions.occurredAt, filters.start));
  if (filters.end) conditions.push(lt(transactions.occurredAt, filters.end));
  if (filters.accountId) {
    conditions.push(
      or(
        eq(transactions.accountId, filters.accountId),
        eq(transactions.destinationAccountId, filters.accountId),
      )!,
    );
  }
  if (filters.categoryId) {
    conditions.push(eq(transactions.categoryId, filters.categoryId));
  }

  const query = filters.query?.trim();
  if (query) {
    conditions.push(
      or(
        ilike(transactions.description, `%${query}%`),
        ilike(financialAccounts.name, `%${query}%`),
        ilike(destinationAccounts.name, `%${query}%`),
        ilike(categories.name, `%${query}%`),
      )!,
    );
  }

  const [result] = await db
    .select({ total: count() })
    .from(transactions)
    .innerJoin(
      financialAccounts,
      and(
        eq(financialAccounts.id, transactions.accountId),
        eq(financialAccounts.userId, transactions.userId),
      ),
    )
    .leftJoin(
      destinationAccounts,
      and(
        eq(destinationAccounts.id, transactions.destinationAccountId),
        eq(destinationAccounts.userId, transactions.userId),
      ),
    )
    .leftJoin(
      categories,
      and(
        eq(categories.id, transactions.categoryId),
        eq(categories.userId, transactions.userId),
      ),
    )
    .where(and(...conditions));

  return result.total;
}

export async function getDashboardData(userId: string, now = new Date()) {
  const monthStart = new Date(
    Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1),
  );
  const previousMonthStart = new Date(
    Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 1, 1),
  );
  const nextMonthStart = new Date(
    Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 1, 1),
  );
  const chartStart = new Date(
    Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 5, 1),
  );
  const monthlyIncome = sql`
    COALESCE(SUM(
      CASE WHEN ${transactions.type} = 'income'
        THEN ${transactions.amount}
        ELSE 0
      END
    ), 0)
  `;
  const monthlyExpenses = sql`
    COALESCE(SUM(
      CASE WHEN ${transactions.type} = 'expense'
        THEN ${transactions.amount}
        ELSE 0
      END
    ), 0)
  `;
  const monthlyPeak = sql`
    GREATEST(
      MAX(${monthlyIncome}) OVER (PARTITION BY ${financialAccounts.currency}),
      MAX(${monthlyExpenses}) OVER (PARTITION BY ${financialAccounts.currency})
    )
  `;

  const accountBalances = db
    .select({
      currency: financialAccounts.currency,
      balance: sql<string>`(
        ${financialAccounts.initialBalance}
        + COALESCE(SUM(${signedBalanceChange}), 0)
      )`.as("balance"),
    })
    .from(financialAccounts)
    .leftJoin(
      transactions,
      and(
        eq(transactions.userId, financialAccounts.userId),
        or(
          eq(transactions.accountId, financialAccounts.id),
          eq(transactions.destinationAccountId, financialAccounts.id),
        ),
      ),
    )
    .where(
      and(
        eq(financialAccounts.userId, userId),
        eq(financialAccounts.isArchived, false),
      ),
    )
    .groupBy(
      financialAccounts.id,
      financialAccounts.currency,
      financialAccounts.initialBalance,
    )
    .as("account_balances");

  const [
    accountRows,
    balanceGroups,
    monthlyTotals,
    previousMonthTotals,
    monthlyFlow,
    yearlyFlow,
    recentTransactions,
  ] = await Promise.all([
    getAccounts(userId, true),
    db
      .select({
        currency: accountBalances.currency,
        balance: sql<string>`SUM(${accountBalances.balance})::text`,
      })
      .from(accountBalances)
      .groupBy(accountBalances.currency)
      .orderBy(accountBalances.currency),
    db
      .select({
        currency: financialAccounts.currency,
        income: sql<string>`COALESCE(SUM(CASE WHEN ${transactions.type} = 'income' THEN ${transactions.amount} ELSE 0 END), 0)::text`,
        expenses: sql<string>`COALESCE(SUM(CASE WHEN ${transactions.type} = 'expense' THEN ${transactions.amount} ELSE 0 END), 0)::text`,
        net: sql<string>`COALESCE(SUM(CASE WHEN ${transactions.type} = 'income' THEN ${transactions.amount} WHEN ${transactions.type} = 'expense' THEN -${transactions.amount} ELSE 0 END), 0)::text`,
      })
      .from(transactions)
      .innerJoin(
        financialAccounts,
        and(
          eq(financialAccounts.id, transactions.accountId),
          eq(financialAccounts.userId, transactions.userId),
        ),
      )
      .where(
        and(
          eq(transactions.userId, userId),
          gte(transactions.occurredAt, monthStart),
          lt(transactions.occurredAt, nextMonthStart),
        ),
      )
      .groupBy(financialAccounts.currency)
      .orderBy(financialAccounts.currency),
    db
      .select({
        currency: financialAccounts.currency,
        income: sql<string>`COALESCE(SUM(CASE WHEN ${transactions.type} = 'income' THEN ${transactions.amount} ELSE 0 END), 0)::text`,
        expenses: sql<string>`COALESCE(SUM(CASE WHEN ${transactions.type} = 'expense' THEN ${transactions.amount} ELSE 0 END), 0)::text`,
        net: sql<string>`COALESCE(SUM(CASE WHEN ${transactions.type} = 'income' THEN ${transactions.amount} WHEN ${transactions.type} = 'expense' THEN -${transactions.amount} ELSE 0 END), 0)::text`,
      })
      .from(transactions)
      .innerJoin(
        financialAccounts,
        and(
          eq(financialAccounts.id, transactions.accountId),
          eq(financialAccounts.userId, transactions.userId),
        ),
      )
      .where(
        and(
          eq(transactions.userId, userId),
          gte(transactions.occurredAt, previousMonthStart),
          lt(transactions.occurredAt, monthStart),
        ),
      )
      .groupBy(financialAccounts.currency)
      .orderBy(financialAccounts.currency),
    db
      .select({
        currency: financialAccounts.currency,
        month: sql<string>`to_char(date_trunc('month', ${transactions.occurredAt}), 'YYYY-MM')`,
        income: sql<string>`COALESCE(SUM(CASE WHEN ${transactions.type} = 'income' THEN ${transactions.amount} ELSE 0 END), 0)::text`,
        expenses: sql<string>`COALESCE(SUM(CASE WHEN ${transactions.type} = 'expense' THEN ${transactions.amount} ELSE 0 END), 0)::text`,
        incomeWidth: sql<string>`CASE WHEN ${monthlyPeak} = 0 THEN '0' ELSE ROUND(${monthlyIncome} * 100 / ${monthlyPeak})::text END`,
        expensesWidth: sql<string>`CASE WHEN ${monthlyPeak} = 0 THEN '0' ELSE ROUND(${monthlyExpenses} * 100 / ${monthlyPeak})::text END`,
      })
      .from(transactions)
      .innerJoin(
        financialAccounts,
        and(
          eq(financialAccounts.id, transactions.accountId),
          eq(financialAccounts.userId, transactions.userId),
        ),
      )
      .where(
        and(
          eq(transactions.userId, userId),
          gte(transactions.occurredAt, chartStart),
          lt(transactions.occurredAt, nextMonthStart),
        ),
      )
      .groupBy(
        financialAccounts.currency,
        sql`date_trunc('month', ${transactions.occurredAt})`,
      )
      .orderBy(
        financialAccounts.currency,
        sql`date_trunc('month', ${transactions.occurredAt})`,
      ),
    db
      .select({
        currency: financialAccounts.currency,
        month: sql<string>`to_char(date_trunc('month', ${transactions.occurredAt}), 'YYYY-MM')`,
        income: sql<string>`COALESCE(SUM(CASE WHEN ${transactions.type} = 'income' THEN ${transactions.amount} ELSE 0 END), 0)::text`,
        expenses: sql<string>`COALESCE(SUM(CASE WHEN ${transactions.type} = 'expense' THEN ${transactions.amount} ELSE 0 END), 0)::text`,
      })
      .from(transactions)
      .innerJoin(
        financialAccounts,
        and(
          eq(financialAccounts.id, transactions.accountId),
          eq(financialAccounts.userId, transactions.userId),
        ),
      )
      .where(eq(transactions.userId, userId))
      .groupBy(
        financialAccounts.currency,
        sql`date_trunc('month', ${transactions.occurredAt})`,
      )
      .orderBy(
        financialAccounts.currency,
        sql`date_trunc('month', ${transactions.occurredAt})`,
      ),
    getTransactions(userId),
  ]);
  const accounts = accountRows.filter((account) => !account.isArchived);

  return {
    accounts,
    allAccounts: accountRows,
    balanceGroups,
    previousMonthTotals,
    monthlyTotals:
      monthlyTotals.length > 0
        ? [
            ...monthlyTotals,
            ...balanceGroups
              .filter(
                (group) =>
                  !monthlyTotals.some(
                    (monthly) => monthly.currency === group.currency,
                  ),
              )
              .map(({ currency }) => ({
                currency,
                income: "0",
                expenses: "0",
                net: "0",
              })),
          ]
        : balanceGroups.length
          ? balanceGroups.map(({ currency }) => ({
              currency,
              income: "0",
              expenses: "0",
              net: "0",
            }))
          : [{ currency: "IDR", income: "0", expenses: "0", net: "0" }],
    monthlyFlow,
    yearlyFlow,
    recentTransactions: recentTransactions.slice(0, 6),
  };
}

export async function getAccountById(userId: string, accountId: string) {
  const [account] = await getAccounts(userId, true).then((rows) =>
    rows.filter((row) => row.id === accountId).slice(0, 1),
  );

  return account ?? null;
}

export async function getTransactionsForAccount(
  userId: string,
  accountId: string,
) {
  const destinationAccounts = alias(financialAccounts, "destination_account");
  const [account] = await db
    .select({ id: financialAccounts.id })
    .from(financialAccounts)
    .where(
      and(
        eq(financialAccounts.id, accountId),
        eq(financialAccounts.userId, userId),
      ),
    )
    .limit(1);

  if (!account) return null;

  return db
    .select({
      id: transactions.id,
      accountId: transactions.accountId,
      destinationAccountId: transactions.destinationAccountId,
      categoryId: transactions.categoryId,
      budgetId: transactions.budgetId,
      type: transactions.type,
      amount: transactions.amount,
      description: transactions.description,
      occurredAt: transactions.occurredAt,
      categoryName: categories.name,
      accountName: financialAccounts.name,
      destinationAccountName: destinationAccounts.name,
      currency: financialAccounts.currency,
      adjustmentDirection: transactions.adjustmentDirection,
    })
    .from(transactions)
    .innerJoin(
      financialAccounts,
      and(
        eq(financialAccounts.id, transactions.accountId),
        eq(financialAccounts.userId, transactions.userId),
      ),
    )
    .leftJoin(
      destinationAccounts,
      and(
        eq(destinationAccounts.id, transactions.destinationAccountId),
        eq(destinationAccounts.userId, transactions.userId),
      ),
    )
    .leftJoin(
      categories,
      and(
        eq(categories.id, transactions.categoryId),
        eq(categories.userId, transactions.userId),
      ),
    )
    .where(
      and(
        eq(transactions.userId, userId),
        or(
          eq(transactions.accountId, accountId),
          eq(transactions.destinationAccountId, accountId),
        ),
      ),
    )
    .orderBy(desc(transactions.occurredAt))
    .limit(100);
}

async function getCategoryBreakdown(
  userId: string,
  type: "income" | "expense",
  start: Date,
  end: Date,
) {
  return db
    .select({
      categoryName: categories.name,
      currency: financialAccounts.currency,
      total: sql<string>`COALESCE(SUM(${transactions.amount}), 0)::text`,
    })
    .from(transactions)
    .innerJoin(
      financialAccounts,
      and(
        eq(financialAccounts.id, transactions.accountId),
        eq(financialAccounts.userId, transactions.userId),
      ),
    )
    .innerJoin(
      categories,
      and(
        eq(categories.id, transactions.categoryId),
        eq(categories.userId, transactions.userId),
      ),
    )
    .where(
      and(
        eq(transactions.userId, userId),
        eq(transactions.type, type),
        gte(transactions.occurredAt, start),
        lt(transactions.occurredAt, end),
      ),
    )
    .groupBy(categories.name, categories.id, financialAccounts.currency)
    .orderBy(sql`SUM(${transactions.amount}) DESC`)
    .limit(8);
}

export async function getCategorySpending(
  userId: string,
  start: Date,
  end: Date,
) {
  return getCategoryBreakdown(userId, "expense", start, end);
}

export async function getCategoryIncome(
  userId: string,
  start: Date,
  end: Date,
) {
  return getCategoryBreakdown(userId, "income", start, end);
}

export async function getCashFlowTrend(
  userId: string,
  start: Date,
  end: Date,
  granularity: "day" | "week" | "month",
) {
  const dateTruncUnit = {
    day: sql.raw("'day'"),
    week: sql.raw("'week'"),
    month: sql.raw("'month'"),
  }[granularity];
  const period = sql`date_trunc(${dateTruncUnit}, ${transactions.occurredAt})`;
  const income = sql`
    COALESCE(SUM(
      CASE WHEN ${transactions.type} = 'income'
        THEN ${transactions.amount}
        ELSE 0
      END
    ), 0)
  `;
  const expenses = sql`
    COALESCE(SUM(
      CASE WHEN ${transactions.type} = 'expense'
        THEN ${transactions.amount}
        ELSE 0
      END
    ), 0)
  `;
  const peak = sql`GREATEST(
    MAX(${income}) OVER (PARTITION BY ${financialAccounts.currency}),
    MAX(${expenses}) OVER (PARTITION BY ${financialAccounts.currency})
  )`;

  return db
    .select({
      period: sql<string>`to_char(${period}, 'YYYY-MM-DD')`,
      currency: financialAccounts.currency,
      income: sql<string>`(${income})::text`,
      expenses: sql<string>`(${expenses})::text`,
      incomeWidth: sql<string>`CASE WHEN ${peak} = 0 THEN '0' ELSE ROUND(${income} * 100 / ${peak})::text END`,
      expensesWidth: sql<string>`CASE WHEN ${peak} = 0 THEN '0' ELSE ROUND(${expenses} * 100 / ${peak})::text END`,
    })
    .from(transactions)
    .innerJoin(
      financialAccounts,
      and(
        eq(financialAccounts.id, transactions.accountId),
        eq(financialAccounts.userId, transactions.userId),
      ),
    )
    .where(
      and(
        eq(transactions.userId, userId),
        inArray(transactions.type, ["income", "expense"]),
        gte(transactions.occurredAt, start),
        lt(transactions.occurredAt, end),
      ),
    )
    .groupBy(financialAccounts.currency, period)
    .orderBy(financialAccounts.currency, period);
}

export async function getTransactionsForExport(
  userId: string,
  filters: {
    start?: Date;
    end?: Date;
    type?: string;
    accountId?: string;
    categoryId?: string;
    query?: string;
    sort?: "newest" | "oldest" | "amount_desc" | "amount_asc";
  } = {},
) {
  const destinationAccounts = alias(
    financialAccounts,
    "export_destination_account",
  );
  const conditions = [eq(transactions.userId, userId)];
  if (
    filters.type &&
    ["income", "expense", "transfer", "adjustment"].includes(filters.type)
  ) {
    conditions.push(eq(transactions.type, filters.type));
  }
  if (filters.start) {
    conditions.push(gte(transactions.occurredAt, filters.start));
  }
  if (filters.end) {
    conditions.push(lt(transactions.occurredAt, filters.end));
  }
  if (filters.accountId) {
    conditions.push(
      or(
        eq(transactions.accountId, filters.accountId),
        eq(transactions.destinationAccountId, filters.accountId),
      )!,
    );
  }
  if (filters.categoryId) {
    conditions.push(eq(transactions.categoryId, filters.categoryId));
  }
  const query = filters.query?.trim();
  if (query) {
    conditions.push(
      or(
        ilike(transactions.description, `%${query}%`),
        ilike(financialAccounts.name, `%${query}%`),
        ilike(destinationAccounts.name, `%${query}%`),
        ilike(categories.name, `%${query}%`),
      )!,
    );
  }

  return db
    .select({
      occurredAt: transactions.occurredAt,
      type: transactions.type,
      amount: transactions.amount,
      accountName: financialAccounts.name,
      destinationAccountName: destinationAccounts.name,
      categoryName: categories.name,
      description: transactions.description,
      currency: financialAccounts.currency,
    })
    .from(transactions)
    .innerJoin(
      financialAccounts,
      and(
        eq(financialAccounts.id, transactions.accountId),
        eq(financialAccounts.userId, transactions.userId),
      ),
    )
    .leftJoin(
      destinationAccounts,
      and(
        eq(destinationAccounts.id, transactions.destinationAccountId),
        eq(destinationAccounts.userId, transactions.userId),
      ),
    )
    .leftJoin(
      categories,
      and(
        eq(categories.id, transactions.categoryId),
        eq(categories.userId, transactions.userId),
      ),
    )
    .where(and(...conditions))
    .orderBy(
      filters.sort === "oldest"
        ? transactions.occurredAt
        : filters.sort === "amount_desc"
          ? desc(transactions.amount)
          : filters.sort === "amount_asc"
            ? transactions.amount
            : desc(transactions.occurredAt),
      desc(transactions.id),
    );
}

export async function getReportTotals(userId: string, start: Date, end: Date) {
  return db
    .select({
      currency: financialAccounts.currency,
      income: sql<string>`COALESCE(SUM(CASE WHEN ${transactions.type} = 'income' THEN ${transactions.amount} ELSE 0 END), 0)::text`,
      expenses: sql<string>`COALESCE(SUM(CASE WHEN ${transactions.type} = 'expense' THEN ${transactions.amount} ELSE 0 END), 0)::text`,
      net: sql<string>`COALESCE(SUM(CASE WHEN ${transactions.type} = 'income' THEN ${transactions.amount} WHEN ${transactions.type} = 'expense' THEN -${transactions.amount} ELSE 0 END), 0)::text`,
    })
    .from(transactions)
    .innerJoin(
      financialAccounts,
      and(
        eq(financialAccounts.id, transactions.accountId),
        eq(financialAccounts.userId, transactions.userId),
      ),
    )
    .where(
      and(
        eq(transactions.userId, userId),
        gte(transactions.occurredAt, start),
        lt(transactions.occurredAt, end),
      ),
    )
    .groupBy(financialAccounts.currency)
    .orderBy(financialAccounts.currency);
}

export async function getUserProfile(userId: string) {
  const [profile] = await db
    .select({
      displayName: userProfiles.displayName,
      defaultCurrency: userProfiles.defaultCurrency,
      timezone: userProfiles.timezone,
      theme: userProfiles.theme,
    })
    .from(userProfiles)
    .where(eq(userProfiles.userId, userId))
    .limit(1);

  return profile ?? null;
}

export async function saveUserPreferences(
  userId: string,
  input: {
    displayName: string | null;
    defaultCurrency: string;
    timezone: string;
    theme: string;
  },
) {
  await db
    .insert(userProfiles)
    .values({
      userId,
      displayName: input.displayName,
      defaultCurrency: input.defaultCurrency,
      timezone: input.timezone,
      theme: input.theme,
    })
    .onConflictDoUpdate({
      target: userProfiles.userId,
      set: {
        displayName: input.displayName,
        defaultCurrency: input.defaultCurrency,
        timezone: input.timezone,
        theme: input.theme,
        updatedAt: new Date(),
      },
    });
}

export async function getAttachmentsForTransactions(
  userId: string,
  transactionIds: string[],
) {
  if (!transactionIds.length) {
    return [];
  }

  return db
    .select({
      id: transactionAttachments.id,
      transactionId: transactionAttachments.transactionId,
      fileName: transactionAttachments.fileName,
      mimeType: transactionAttachments.mimeType,
      fileSize: transactionAttachments.fileSize,
      createdAt: transactionAttachments.createdAt,
    })
    .from(transactionAttachments)
    .where(
      and(
        eq(transactionAttachments.userId, userId),
        inArray(transactionAttachments.transactionId, transactionIds),
      ),
    )
    .orderBy(
      desc(transactionAttachments.createdAt),
      desc(transactionAttachments.id),
    );
}

export async function getAccountDetailData(userId: string, accountId: string) {
  const [account, transactionsForAccount, accounts, budgets, categories] =
    await Promise.all([
      getAccountById(userId, accountId),
      getTransactionsForAccount(userId, accountId),
      getAccounts(userId),
      getBudgets(userId),
      getCategories(userId),
    ]);

  if (!account || !transactionsForAccount) return null;

  const attachments = await getAttachmentsForTransactions(
    userId,
    transactionsForAccount.map((transaction) => transaction.id),
  );
  const attachmentsByTransaction: Record<
    string,
    typeof attachments
  > = {};
  for (const attachment of attachments) {
    attachmentsByTransaction[attachment.transactionId] ??= [];
    attachmentsByTransaction[attachment.transactionId].push(attachment);
  }

  return {
    account,
    transactions: transactionsForAccount,
    accounts,
    budgets,
    categories,
    attachmentsByTransaction,
  };
}

export type AccountDetailData = NonNullable<
  Awaited<ReturnType<typeof getAccountDetailData>>
>;

export async function getTransactionAttachments(
  userId: string,
  transactionId: string,
) {
  return db
    .select({
      id: transactionAttachments.id,
      transactionId: transactionAttachments.transactionId,
      storageKey: transactionAttachments.storageKey,
      fileName: transactionAttachments.fileName,
      mimeType: transactionAttachments.mimeType,
      fileSize: transactionAttachments.fileSize,
      createdAt: transactionAttachments.createdAt,
    })
    .from(transactionAttachments)
    .where(
      and(
        eq(transactionAttachments.userId, userId),
        eq(transactionAttachments.transactionId, transactionId),
      ),
    )
    .orderBy(
      desc(transactionAttachments.createdAt),
      desc(transactionAttachments.id),
    );
}

export async function getAttachmentById(userId: string, attachmentId: string) {
  const [attachment] = await db
    .select({
      id: transactionAttachments.id,
      transactionId: transactionAttachments.transactionId,
      storageKey: transactionAttachments.storageKey,
      fileName: transactionAttachments.fileName,
      mimeType: transactionAttachments.mimeType,
      fileSize: transactionAttachments.fileSize,
    })
    .from(transactionAttachments)
    .where(
      and(
        eq(transactionAttachments.id, attachmentId),
        eq(transactionAttachments.userId, userId),
      ),
    )
    .limit(1);

  return attachment ?? null;
}

export async function replaceTransactionAttachment(
  userId: string,
  attachmentId: string,
  input: {
    storageKey: string;
    fileName: string;
    mimeType: string;
    fileSize: number;
  },
) {
  return db.transaction(async (tx) => {
    const [existing] = await tx
      .select({ storageKey: transactionAttachments.storageKey })
      .from(transactionAttachments)
      .where(
        and(
          eq(transactionAttachments.id, attachmentId),
          eq(transactionAttachments.userId, userId),
        ),
      )
      .for("update")
      .limit(1);

    if (!existing) return null;

    const [updated] = await tx
      .update(transactionAttachments)
      .set(input)
      .where(
        and(
          eq(transactionAttachments.id, attachmentId),
          eq(transactionAttachments.userId, userId),
        ),
      )
      .returning({
        id: transactionAttachments.id,
        transactionId: transactionAttachments.transactionId,
        fileName: transactionAttachments.fileName,
        mimeType: transactionAttachments.mimeType,
        fileSize: transactionAttachments.fileSize,
      });

    return updated
      ? { attachment: updated, previousStorageKey: existing.storageKey }
      : null;
  });
}

export async function createTransactionAttachment(
  userId: string,
  input: {
    transactionId: string;
    storageKey: string;
    fileName: string;
    mimeType: string;
    fileSize: number;
  },
) {
  return db.transaction(async (tx) => {
    const [transaction] = await tx
      .select({ id: transactions.id })
      .from(transactions)
      .where(
        and(
          eq(transactions.id, input.transactionId),
          eq(transactions.userId, userId),
        ),
      )
      .for("update")
      .limit(1);

    if (!transaction) {
      throw new FinanceInputError("Transaction was not found.");
    }

    const [{ existingCount }] = await tx
      .select({ existingCount: count() })
      .from(transactionAttachments)
      .where(
        and(
          eq(transactionAttachments.userId, userId),
          eq(transactionAttachments.transactionId, input.transactionId),
        ),
      );

    if (existingCount >= 3) {
      throw new FinanceInputError(
        "A transaction can have at most 3 attachments.",
      );
    }

    const [created] = await tx
      .insert(transactionAttachments)
      .values({
        userId,
        transactionId: input.transactionId,
        storageKey: input.storageKey,
        fileName: input.fileName,
        mimeType: input.mimeType,
        fileSize: input.fileSize,
      })
      .returning({
        id: transactionAttachments.id,
        transactionId: transactionAttachments.transactionId,
        fileName: transactionAttachments.fileName,
        mimeType: transactionAttachments.mimeType,
        fileSize: transactionAttachments.fileSize,
        createdAt: transactionAttachments.createdAt,
      });

    return created;
  });
}

export async function deleteTransactionAttachment(
  userId: string,
  attachmentId: string,
) {
  const [deleted] = await db
    .delete(transactionAttachments)
    .where(
      and(
        eq(transactionAttachments.id, attachmentId),
        eq(transactionAttachments.userId, userId),
      ),
    )
    .returning({
      id: transactionAttachments.id,
      storageKey: transactionAttachments.storageKey,
    });

  return deleted ?? null;
}

export async function getBackupData(userId: string) {
  const [
    profile,
    accounts,
    categoryList,
    transactionList,
    budgetList,
    attachmentList,
  ] = await Promise.all([
    getUserProfile(userId),
    getAccounts(userId, true),
    getCategoriesIncludingArchived(userId),
    getTransactionsForExport(userId, { sort: "newest" }),
    getBudgets(userId),
    db
      .select({
        id: transactionAttachments.id,
        transactionId: transactionAttachments.transactionId,
        fileName: transactionAttachments.fileName,
        mimeType: transactionAttachments.mimeType,
        fileSize: transactionAttachments.fileSize,
        createdAt: transactionAttachments.createdAt,
      })
      .from(transactionAttachments)
      .where(eq(transactionAttachments.userId, userId)),
  ]);

  return {
    exportedAt: new Date().toISOString(),
    profile,
    accounts,
    categories: categoryList,
    transactions: transactionList,
    budgets: budgetList,
    attachments: attachmentList,
  };
}
