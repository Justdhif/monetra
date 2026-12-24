"use server";

import { randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getWhatsAppEnv } from "@/config/env";
import { requireCurrentUser } from "@/infrastructure/auth/require-current-user";
import {
  archiveCategory,
  archiveAccount,
  createBudget,
  createCategory,
  createAccount,
  createTransaction,
  createTransactionAttachment,
  deleteBudget,
  deleteTransaction,
  FinanceInputError,
  getAccountById,
  getAccounts,
  getAttachmentsForTransactions,
  getBudgets,
  getTransactionAttachments,
  getCategories,
  getTransactionsForAccount,
  saveUserPreferences,
  restoreAccount,
  restoreCategory,
  updateAccount,
  updateBudget,
  updateCategory,
  updateTransaction,
} from "@/infrastructure/database/repositories/finance-repository";
import {
  createWhatsAppLinkCode,
  removeWhatsAppConnection,
} from "@/infrastructure/database/repositories/whatsapp-repository";
import {
  deleteAttachmentObject,
  StorageConfigurationError,
  uploadAttachmentObject,
} from "@/infrastructure/storage/neon-object-storage";
import {
  MAX_ATTACHMENTS_PER_TRANSACTION,
  sanitizeAttachmentFileName,
  validateAttachmentFile,
} from "@/lib/validators/attachment-validation";
import {
  accountSchema,
  budgetSchema,
  categorySchema,
  preferencesSchema,
  transactionSchema,
} from "@/lib/validators/finance-schemas";

export interface FinanceActionState {
  message: string;
  success: boolean;
  theme?: string;
}

export interface WhatsAppActionState {
  message: string;
  success: boolean;
  pairingCode?: string;
  expiresAt?: string;
}

export interface AccountDetailData {
  account: NonNullable<Awaited<ReturnType<typeof getAccountById>>>;
  transactions: NonNullable<
    Awaited<ReturnType<typeof getTransactionsForAccount>>
  >;
  accounts: Awaited<ReturnType<typeof getAccounts>>;
  budgets: Awaited<ReturnType<typeof getBudgets>>;
  categories: Awaited<ReturnType<typeof getCategories>>;
  attachmentsByTransaction: Record<
    string,
    Awaited<ReturnType<typeof getAttachmentsForTransactions>>
  >;
}

export type AccountDetailActionResult =
  | { success: true; data: AccountDetailData }
  | { success: false; message: string };

const initialState: FinanceActionState = { message: "", success: false };

function readFormString(formData: FormData, key: string) {
  const value = formData.get(key);
  return typeof value === "string" ? value : "";
}

function validationMessage(error: z.ZodError) {
  return error.issues[0]?.message ?? "Check the form and try again.";
}

export async function createAccountAction(
  _previousState: FinanceActionState = initialState,
  formData: FormData,
): Promise<FinanceActionState> {
  void _previousState;
  const parsed = accountSchema.safeParse({
    name: readFormString(formData, "name"),
    type: readFormString(formData, "type"),
    initialBalance: readFormString(formData, "initialBalance"),
    currency: readFormString(formData, "currency"),
  });

  if (!parsed.success) {
    return { message: validationMessage(parsed.error), success: false };
  }

  const user = await requireCurrentUser();
  await createAccount(user.id, parsed.data);
  revalidatePath("/");

  return { message: "Account created.", success: true };
}

export async function getAccountDetailAction(
  accountId: string,
): Promise<AccountDetailActionResult> {
  const parsedId = z.uuid().safeParse(accountId);
  if (!parsedId.success) {
    return { success: false, message: "Account not found." };
  }

  const user = await requireCurrentUser();
  const [account, transactions, accounts, budgets, categories] = await Promise.all([
    getAccountById(user.id, parsedId.data),
    getTransactionsForAccount(user.id, parsedId.data),
    getAccounts(user.id),
    getBudgets(user.id),
    getCategories(user.id),
  ]);

  if (!account || !transactions) {
    return { success: false, message: "Account not found." };
  }

  const attachments = await getAttachmentsForTransactions(
    user.id,
    transactions.map((transaction) => transaction.id),
  );
  const attachmentsByTransaction: AccountDetailData["attachmentsByTransaction"] =
    {};
  for (const attachment of attachments) {
    attachmentsByTransaction[attachment.transactionId] ??= [];
    attachmentsByTransaction[attachment.transactionId].push(attachment);
  }

  return {
    success: true,
    data: {
      account,
      transactions,
      accounts,
      budgets,
      categories,
      attachmentsByTransaction,
    },
  };
}

export async function updateAccountAction(
  _previousState: FinanceActionState,
  formData: FormData,
): Promise<FinanceActionState> {
  void _previousState;
  const parsedId = z.uuid().safeParse(readFormString(formData, "accountId"));
  const parsed = accountSchema.safeParse({
    name: readFormString(formData, "name"),
    type: readFormString(formData, "type"),
    initialBalance: readFormString(formData, "initialBalance"),
    currency: readFormString(formData, "currency"),
  });
  if (!parsedId.success || !parsed.success) {
    return {
      message: parsed.success
        ? "Invalid account identifier."
        : validationMessage(parsed.error),
      success: false,
    };
  }

  const user = await requireCurrentUser();
  try {
    await updateAccount(user.id, parsedId.data, parsed.data);
  } catch (error) {
    if (error instanceof FinanceInputError) {
      return { message: error.message, success: false };
    }
    throw error;
  }
  revalidatePath("/");
  return { message: "Account updated.", success: true };
}

export async function createTransactionAction(
  _previousState: FinanceActionState = initialState,
  formData: FormData,
): Promise<FinanceActionState> {
  void _previousState;
  const parsed = transactionSchema.safeParse({
    type: readFormString(formData, "type"),
    amount: readFormString(formData, "amount"),
    accountId: readFormString(formData, "accountId"),
    destinationAccountId: readFormString(formData, "destinationAccountId"),
    categoryId: readFormString(formData, "categoryId"),
    budgetId: readFormString(formData, "budgetId"),
    adjustmentDirection: readFormString(formData, "adjustmentDirection"),
    description: readFormString(formData, "description"),
    occurredAt: readFormString(formData, "occurredAt"),
  });

  if (!parsed.success) {
    return { message: validationMessage(parsed.error), success: false };
  }

  const attachmentFiles = formData
    .getAll("attachments")
    .filter((entry): entry is File => entry instanceof File && entry.size > 0);

  if (attachmentFiles.length > MAX_ATTACHMENTS_PER_TRANSACTION) {
    return {
      message: `A transaction can have at most ${MAX_ATTACHMENTS_PER_TRANSACTION} attachments.`,
      success: false,
    };
  }

  for (const file of attachmentFiles) {
    const fileError = validateAttachmentFile(file);
    if (fileError) {
      return { message: fileError, success: false };
    }
  }

  const user = await requireCurrentUser();
  const uploadedKeys: string[] = [];

  try {
    const transaction = await createTransaction(user.id, {
      ...parsed.data,
      destinationAccountId: parsed.data.destinationAccountId || undefined,
      categoryId: parsed.data.categoryId || undefined,
      budgetId: parsed.data.budgetId || undefined,
      adjustmentDirection:
        parsed.data.adjustmentDirection === ""
          ? undefined
          : parsed.data.adjustmentDirection,
      description: parsed.data.description || undefined,
      occurredAt: new Date(`${parsed.data.occurredAt}T00:00:00.000Z`),
    });

    for (const file of attachmentFiles) {
      const safeName = sanitizeAttachmentFileName(file.name);
      const storageKey = `users/${user.id}/transactions/${transaction.id}/${randomUUID()}-${safeName}`;
      const buffer = new Uint8Array(await file.arrayBuffer());

      await uploadAttachmentObject({
        key: storageKey,
        body: buffer,
        contentType: file.type,
      });
      uploadedKeys.push(storageKey);

      await createTransactionAttachment(user.id, {
        transactionId: transaction.id,
        storageKey,
        fileName: safeName,
        mimeType: file.type,
        fileSize: file.size,
      });
    }
  } catch (error) {
    await Promise.all(
      uploadedKeys.map((key) =>
        deleteAttachmentObject(key).catch(() => undefined),
      ),
    );

    if (
      error instanceof FinanceInputError ||
      error instanceof StorageConfigurationError
    ) {
      return { message: error.message, success: false };
    }

    throw error;
  }

  revalidatePath("/");
  revalidatePath("/transactions");

  return { message: "Transaction saved.", success: true };
}

export async function updateTransactionAction(
  _previousState: FinanceActionState,
  formData: FormData,
): Promise<FinanceActionState> {
  void _previousState;
  const parsedId = z.uuid().safeParse(readFormString(formData, "transactionId"));
  const parsed = transactionSchema.safeParse({
    type: readFormString(formData, "type"),
    amount: readFormString(formData, "amount"),
    accountId: readFormString(formData, "accountId"),
    destinationAccountId: readFormString(formData, "destinationAccountId"),
    categoryId: readFormString(formData, "categoryId"),
    budgetId: readFormString(formData, "budgetId"),
    adjustmentDirection: readFormString(formData, "adjustmentDirection"),
    description: readFormString(formData, "description"),
    occurredAt: readFormString(formData, "occurredAt"),
  });

  if (!parsedId.success || !parsed.success) {
    return {
      message: parsed.success
        ? "Invalid transaction identifier."
        : validationMessage(parsed.error),
      success: false,
    };
  }

  const user = await requireCurrentUser();
  const addedFiles = formData
    .getAll("attachments")
    .filter((value): value is File => value instanceof File && value.size > 0);
  const replacementFiles = formData
    .getAll("replacementFiles")
    .filter((value): value is File => value instanceof File && value.size > 0);
  const replacementIds = formData
    .getAll("replacementAttachmentIds")
    .filter((value): value is string => typeof value === "string");
  const deletionIds = formData
    .getAll("removedAttachmentIds")
    .filter((value): value is string => typeof value === "string");

  if (
    replacementFiles.length !== replacementIds.length ||
    [...replacementIds, ...deletionIds].some(
      (attachmentId) => !z.uuid().safeParse(attachmentId).success,
    )
  ) {
    return {
      message: "Invalid attachment changes. Refresh the transaction and try again.",
      success: false,
    };
  }

  const transactionAttachments = await getTransactionAttachments(
    user.id,
    parsedId.data,
  );
  const existingById = new Map(
    transactionAttachments.map((attachment) => [attachment.id, attachment]),
  );
  const changedIds = [...replacementIds, ...deletionIds];
  if (
    new Set(changedIds).size !== changedIds.length ||
    changedIds.some((attachmentId) => !existingById.has(attachmentId)) ||
    replacementFiles.some((file) => !file.type.startsWith("image/")) ||
    replacementIds.some(
      (attachmentId) =>
        !existingById.get(attachmentId)?.mimeType.startsWith("image/"),
    ) ||
    transactionAttachments.length -
      deletionIds.length +
      addedFiles.length >
      MAX_ATTACHMENTS_PER_TRANSACTION
  ) {
    return {
      message:
        "One or more attachments changed. Refresh the transaction and try again.",
      success: false,
    };
  }

  const filesToUpload = [...addedFiles, ...replacementFiles];
  for (const file of filesToUpload) {
    const fileError = validateAttachmentFile(file);
    if (fileError) return { message: fileError, success: false };
  }

  const uploadedKeys: string[] = [];
  let previousStorageKeys: string[];
  try {
    const uploadedAttachments = [];
    for (const file of filesToUpload) {
      const safeName = sanitizeAttachmentFileName(file.name);
      const storageKey = `users/${user.id}/transactions/${parsedId.data}/${randomUUID()}-${safeName}`;
      await uploadAttachmentObject({
        key: storageKey,
        body: new Uint8Array(await file.arrayBuffer()),
        contentType: file.type,
      });
      uploadedKeys.push(storageKey);
      uploadedAttachments.push({
        storageKey,
        fileName: safeName,
        mimeType: file.type,
        fileSize: file.size,
      });
    }

    const additions = uploadedAttachments.slice(0, addedFiles.length);
    const replacements = uploadedAttachments
      .slice(addedFiles.length)
      .map((attachment, index) => ({
        ...attachment,
        attachmentId: replacementIds[index],
      }));
    previousStorageKeys = await updateTransaction(
      user.id,
      parsedId.data,
      {
        ...parsed.data,
        destinationAccountId: parsed.data.destinationAccountId || undefined,
        categoryId: parsed.data.categoryId || undefined,
        adjustmentDirection:
          parsed.data.adjustmentDirection === ""
            ? undefined
            : parsed.data.adjustmentDirection,
        description: parsed.data.description || undefined,
        occurredAt: new Date(`${parsed.data.occurredAt}T00:00:00.000Z`),
      },
      { additions, replacements, deletions: deletionIds },
    );
  } catch (error) {
    const cleanupResults = await Promise.allSettled(
      uploadedKeys.map((key) => deleteAttachmentObject(key)),
    );
    cleanupResults.forEach((result, index) => {
      if (result.status === "rejected") {
        console.error(
          "Failed to clean up an uncommitted attachment object.",
          { key: uploadedKeys[index], error: result.reason },
        );
      }
    });
    const cleanupWarning = cleanupResults.some(
      (result) => result.status === "rejected",
    )
      ? " Some uploaded files could not be removed from storage."
      : "";
    if (error instanceof FinanceInputError) {
      return { message: `${error.message}${cleanupWarning}`, success: false };
    }
    if (error instanceof StorageConfigurationError) {
      return { message: `${error.message}${cleanupWarning}`, success: false };
    }

    throw error;
  }

  const cleanupResults = await Promise.allSettled(
    previousStorageKeys.map((key) => deleteAttachmentObject(key)),
  );
  const hasCleanupFailure = cleanupResults.some(
    (result) => result.status === "rejected",
  );
  cleanupResults.forEach((result, index) => {
    if (result.status === "rejected") {
      console.error("Failed to remove replaced transaction attachment.", {
        key: previousStorageKeys[index],
        error: result.reason,
      });
    }
  });

  revalidatePath("/");
  revalidatePath("/transactions");
  return {
    message: hasCleanupFailure
      ? "Transaction updated, but an old attachment could not be removed from storage."
      : "Transaction updated.",
    success: true,
  };
}

export async function deleteTransactionAction(
  _previousState: FinanceActionState,
  formData: FormData,
): Promise<FinanceActionState> {
  void _previousState;
  const parsedId = z.uuid().safeParse(readFormString(formData, "transactionId"));
  if (!parsedId.success) {
    return { message: "Invalid transaction identifier.", success: false };
  }

  const user = await requireCurrentUser();
  try {
    await deleteTransaction(user.id, parsedId.data);
  } catch (error) {
    if (error instanceof FinanceInputError) {
      return { message: error.message, success: false };
    }
    throw error;
  }
  revalidatePath("/");
  revalidatePath("/transactions");
  return { message: "Transaction deleted.", success: true };
}

export async function archiveAccountAction(
  _previousState: FinanceActionState,
  formData: FormData,
): Promise<FinanceActionState> {
  void _previousState;
  const parsedId = z.uuid().safeParse(readFormString(formData, "accountId"));
  if (!parsedId.success) {
    return { message: "Invalid account identifier.", success: false };
  }

  const user = await requireCurrentUser();
  try {
    await archiveAccount(user.id, parsedId.data);
  } catch (error) {
    if (error instanceof FinanceInputError) {
      return { message: error.message, success: false };
    }
    throw error;
  }
  revalidatePath("/");
  return { message: "Account archived.", success: true };
}

export async function restoreAccountAction(
  _previousState: FinanceActionState,
  formData: FormData,
): Promise<FinanceActionState> {
  void _previousState;
  const parsedId = z.uuid().safeParse(readFormString(formData, "accountId"));
  if (!parsedId.success) {
    return { message: "Invalid account identifier.", success: false };
  }

  const user = await requireCurrentUser();
  try {
    await restoreAccount(user.id, parsedId.data);
  } catch (error) {
    if (error instanceof FinanceInputError) {
      return { message: error.message, success: false };
    }
    throw error;
  }
  revalidatePath("/");
  return { message: "Account restored.", success: true };
}

export async function createCategoryAction(
  _previousState: FinanceActionState,
  formData: FormData,
): Promise<FinanceActionState> {
  void _previousState;
  const parsed = categorySchema.safeParse({
    name: readFormString(formData, "name"),
    type: readFormString(formData, "type"),
  });
  if (!parsed.success) {
    return { message: validationMessage(parsed.error), success: false };
  }

  const user = await requireCurrentUser();
  try {
    await createCategory(user.id, parsed.data);
  } catch (error) {
    if (error instanceof FinanceInputError) {
      return { message: error.message, success: false };
    }
    throw error;
  }

  revalidatePath("/profile");
  revalidatePath("/transactions");
  return { message: "Category created.", success: true };
}

export async function archiveCategoryAction(
  _previousState: FinanceActionState,
  formData: FormData,
): Promise<FinanceActionState> {
  void _previousState;
  const parsedId = z.uuid().safeParse(readFormString(formData, "categoryId"));
  if (!parsedId.success) {
    return { message: "Invalid category identifier.", success: false };
  }

  const user = await requireCurrentUser();
  try {
    await archiveCategory(user.id, parsedId.data);
  } catch (error) {
    if (error instanceof FinanceInputError) {
      return { message: error.message, success: false };
    }
    throw error;
  }
  revalidatePath("/profile");
  revalidatePath("/transactions");
  return { message: "Category archived.", success: true };
}

export async function restoreCategoryAction(
  _previousState: FinanceActionState,
  formData: FormData,
): Promise<FinanceActionState> {
  void _previousState;
  const parsedId = z.uuid().safeParse(readFormString(formData, "categoryId"));
  if (!parsedId.success) {
    return { message: "Invalid category identifier.", success: false };
  }

  const user = await requireCurrentUser();
  try {
    await restoreCategory(user.id, parsedId.data);
  } catch (error) {
    if (error instanceof FinanceInputError) {
      return { message: error.message, success: false };
    }
    throw error;
  }
  revalidatePath("/profile");
  revalidatePath("/transactions");
  return { message: "Category restored.", success: true };
}

export async function updateCategoryAction(
  _previousState: FinanceActionState,
  formData: FormData,
): Promise<FinanceActionState> {
  void _previousState;
  const parsedId = z.uuid().safeParse(readFormString(formData, "categoryId"));
  const parsed = categorySchema.safeParse({
    name: readFormString(formData, "name"),
    type: readFormString(formData, "type"),
  });
  if (!parsedId.success || !parsed.success) {
    return {
      message: parsed.success
        ? "Invalid category identifier."
        : validationMessage(parsed.error),
      success: false,
    };
  }

  const user = await requireCurrentUser();
  try {
    await updateCategory(user.id, parsedId.data, parsed.data);
  } catch (error) {
    if (error instanceof FinanceInputError) {
      return { message: error.message, success: false };
    }
    throw error;
  }

  revalidatePath("/profile");
  revalidatePath("/transactions");
  return { message: "Category updated.", success: true };
}

export async function createBudgetAction(
  _previousState: FinanceActionState,
  formData: FormData,
): Promise<FinanceActionState> {
  void _previousState;
  const parsed = budgetSchema.safeParse({
    categoryId: readFormString(formData, "categoryId"),
    budgetType: readFormString(formData, "budgetType") || "category",
    name: readFormString(formData, "name"),
    amount: readFormString(formData, "amount"),
    currency: readFormString(formData, "currency"),
    periodStart: readFormString(formData, "periodStart"),
    periodEnd: readFormString(formData, "periodEnd"),
  });
  if (!parsed.success) {
    return { message: validationMessage(parsed.error), success: false };
  }

  const user = await requireCurrentUser();
  try {
    await createBudget(user.id, parsed.data);
  } catch (error) {
    if (error instanceof FinanceInputError) {
      return { message: error.message, success: false };
    }
    throw error;
  }

  revalidatePath("/budgets");
  revalidatePath("/");
  return { message: "Budget created.", success: true };
}

export async function updateBudgetAction(
  _previousState: FinanceActionState,
  formData: FormData,
): Promise<FinanceActionState> {
  void _previousState;
  const parsedId = z.uuid().safeParse(readFormString(formData, "budgetId"));
  const parsed = budgetSchema.safeParse({
    categoryId: readFormString(formData, "categoryId"),
    budgetType: readFormString(formData, "budgetType") || "category",
    name: readFormString(formData, "name"),
    amount: readFormString(formData, "amount"),
    currency: readFormString(formData, "currency"),
    periodStart: readFormString(formData, "periodStart"),
    periodEnd: readFormString(formData, "periodEnd"),
  });
  if (!parsedId.success || !parsed.success) {
    return {
      message: parsed.success
        ? "Invalid budget identifier."
        : validationMessage(parsed.error),
      success: false,
    };
  }

  const user = await requireCurrentUser();
  try {
    await updateBudget(user.id, parsedId.data, parsed.data);
  } catch (error) {
    if (error instanceof FinanceInputError) {
      return { message: error.message, success: false };
    }
    throw error;
  }

  revalidatePath("/budgets");
  revalidatePath("/");
  return { message: "Budget updated.", success: true };
}

export async function deleteBudgetAction(
  _previousState: FinanceActionState,
  formData: FormData,
): Promise<FinanceActionState> {
  void _previousState;
  const parsedId = z.uuid().safeParse(readFormString(formData, "budgetId"));
  if (!parsedId.success) {
    return { message: "Invalid budget identifier.", success: false };
  }
  const user = await requireCurrentUser();
  try {
    await deleteBudget(user.id, parsedId.data);
  } catch (error) {
    if (error instanceof FinanceInputError) {
      return { message: error.message, success: false };
    }
    throw error;
  }
  revalidatePath("/budgets");
  revalidatePath("/");
  return { message: "Budget deleted.", success: true };
}

export async function savePreferencesAction(
  _previousState: FinanceActionState,
  formData: FormData,
): Promise<FinanceActionState> {
  void _previousState;
  const parsed = preferencesSchema.safeParse({
    displayName: readFormString(formData, "displayName"),
    defaultCurrency: readFormString(formData, "defaultCurrency"),
    timezone: readFormString(formData, "timezone"),
    theme: readFormString(formData, "theme"),
  });
  if (!parsed.success) {
    return { message: validationMessage(parsed.error), success: false };
  }

  try {
    new Intl.DateTimeFormat("en", { timeZone: parsed.data.timezone });
  } catch {
    return { message: "Enter a valid time zone.", success: false };
  }

  const user = await requireCurrentUser();
  await saveUserPreferences(user.id, {
    displayName: parsed.data.displayName || null,
    defaultCurrency: parsed.data.defaultCurrency,
    timezone: parsed.data.timezone,
    theme: parsed.data.theme,
  });
  revalidatePath("/");
  revalidatePath("/profile");
  return {
    message: "Preferences saved.",
    success: true,
    theme: parsed.data.theme,
  };
}

export async function createWhatsAppLinkCodeAction(
  _previousState: WhatsAppActionState,
  _formData: FormData,
): Promise<WhatsAppActionState> {
  void _previousState;
  void _formData;
  const user = await requireCurrentUser();
  if (!getWhatsAppEnv().configured) {
    return {
      message: "WhatsApp Cloud API belum dikonfigurasi di server.",
      success: false,
    };
  }

  const { code, expiresAt } = await createWhatsAppLinkCode(user.id);
  revalidatePath("/profile");
  return {
    message: "Kode penautan dibuat. Kirim ke nomor WhatsApp bisnis Monetra.",
    success: true,
    pairingCode: code,
    expiresAt: expiresAt.toISOString(),
  };
}

export async function removeWhatsAppConnectionAction(
  _previousState: WhatsAppActionState,
  _formData: FormData,
): Promise<WhatsAppActionState> {
  void _previousState;
  void _formData;
  const user = await requireCurrentUser();
  await removeWhatsAppConnection(user.id);
  revalidatePath("/profile");
  return {
    message: "WhatsApp berhasil dilepas dari akun Monetra.",
    success: true,
  };
}
