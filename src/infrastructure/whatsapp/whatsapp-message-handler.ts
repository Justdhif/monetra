import "server-only";

import { randomUUID } from "node:crypto";
import { getWhatsAppEnv } from "@/config/env";
import {
  getAccounts,
  getBudgets,
  getCashFlowTrend,
  getCategories,
  getCategoryIncome,
  getCategorySpending,
  FinanceInputError,
  getAttachmentsForTransactions,
  getReportTotals,
  getTransactions,
  getTransactionAttachments,
  validateTransaction,
} from "@/infrastructure/database/repositories/finance-repository";
import {
  cancelWhatsAppPendingTransaction,
  cancelWhatsAppPendingAction,
  confirmWhatsAppPendingAction,
  confirmWhatsAppPendingTransaction,
  createWhatsAppPendingTransaction,
  createWhatsAppPendingAction,
  findWhatsAppTransactionsByReference,
  getWhatsAppConnectionBySender,
  getWhatsAppPendingActionByCode,
  getWhatsAppPendingTransactionBySource,
  getWhatsAppProfileTimezone,
  getWhatsAppTransactionOptions,
  linkWhatsAppConnection,
} from "@/infrastructure/database/repositories/whatsapp-repository";
import {
  downloadWhatsAppImage,
  sendWhatsAppText,
  sendWhatsAppTypingIndicator,
  WhatsAppApiError,
  WhatsAppMediaError,
} from "@/infrastructure/whatsapp/whatsapp-cloud-api";
import {
  deleteAttachmentObject,
  StorageConfigurationError,
  uploadAttachmentObject,
} from "@/infrastructure/storage/neon-object-storage";
import {
  answerWithGroqAgent,
  GroqAgentError,
} from "@/infrastructure/whatsapp/groq-agent";
import { divideMoneyByDays, formatMoney } from "@/lib/format-money";
import {
  parseWhatsAppAttachmentReplacementCommand,
  parseWhatsAppCommand,
  type WhatsAppBudgetCommand,
  type WhatsAppCommand,
  type WhatsAppTransactionCommand,
} from "@/lib/whatsapp-command";
import {
  budgetSchema,
  transactionSchema,
} from "@/lib/validators/finance-schemas";
import {
  createWhatsAppConfirmationCode,
} from "@/lib/whatsapp-security";
import {
  hasValidImageSignature,
  MAX_ATTACHMENT_BYTES,
  sanitizeAttachmentFileName,
} from "@/lib/validators/attachment-validation";
import type {
  WhatsAppWebhookMessage,
  WhatsAppWebhookPayload,
} from "@/lib/validators/whatsapp-webhook-schema";
import type {
  BudgetInput,
  TransactionInput,
} from "@/infrastructure/database/repositories/finance-repository";
import type {
  WhatsAppBudgetPreview,
  WhatsAppPendingActionPayload,
  WhatsAppTransactionPreview,
} from "@/infrastructure/database/schema/whatsapp.schema";

const HELP_MESSAGE = [
  "Perintah Monetra:",
  "bantuan — lihat daftar perintah",
  "akun — lihat akun aktif",
  "kategori masuk atau kategori keluar — lihat kategori",
  "transaksi [YYYY-MM] — lihat 10 transaksi terakhir atau bulan tertentu",
  "Kirim foto dengan caption: ganti lampiran <ref> <nomor>",
  "masuk 5000000 | Salary | Bank | gaji",
  "keluar 25000 | Food | Cash | makan siang",
  "transfer 100000 | Bank | Cash | pindah tunai",
  "koreksi naik 50000 | Cash | saldo awal",
  "ubah <ref> | keluar 25000 | Food | Cash | makan siang | 2026-12-22",
  "hapus <ref> — hapus transaksi setelah konfirmasi",
  "budget — lihat budget; budget buat/ubah/hapus — kelola budget",
  "insight [YYYY-MM atau YYYY-MM-DD|YYYY-MM-DD] — ringkasan insight",
  "konfirmasi <kode> — menyetujui perubahan",
  "batal <kode> — membatalkan perubahan",
  "Setiap perubahan transaksi atau budget perlu konfirmasi.",
].join("\n");

function localDate(timezone: string, now = new Date()) {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: timezone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(now);
  const values = Object.fromEntries(
    parts.map((part) => [part.type, part.value]),
  );
  return `${values.year}-${values.month}-${values.day}`;
}

function findUniqueByName<T extends { name: string }>(
  items: T[],
  requestedName: string,
) {
  const matching = items.filter(
    (item) =>
      item.name.toLocaleLowerCase("id-ID") ===
      requestedName.toLocaleLowerCase("id-ID"),
  );

  return matching.length === 1 ? matching[0] : null;
}

async function handleLinkCommand(waId: string, code: string) {
  const result = await linkWhatsAppConnection(waId, code);

  if (result === "linked") {
    return "WhatsApp berhasil ditautkan ke akun Monetra Anda.";
  }
  if (result === "already-linked") {
    return "Nomor WhatsApp ini sudah ditautkan ke akun Monetra lain.";
  }

  const existingConnection = await getWhatsAppConnectionBySender(waId);
  return existingConnection
    ? "Nomor WhatsApp ini sudah terhubung ke Monetra."
    : "Kode tidak valid atau sudah kedaluwarsa. Buat kode baru dari halaman Profile Monetra.";
}

async function handleDraftCommand(
  userId: string,
  waId: string,
  messageId: string,
  command: WhatsAppTransactionCommand & {
    type: "income" | "expense";
    categoryName: string;
  },
) {
  const env = getWhatsAppEnv();
  if (!env.appSecret) {
    throw new Error("WhatsApp app secret is not configured.");
  }
  const confirmationCode = createWhatsAppConfirmationCode(
    messageId,
    env.appSecret,
  );
  const previousDraft = await getWhatsAppPendingTransactionBySource(
    userId,
    waId,
    messageId,
  );

  if (previousDraft) {
    if (previousDraft.status === "confirmed") {
      return "Transaksi dari pesan ini sudah tersimpan.";
    }
    if (
      previousDraft.status !== "pending" ||
      previousDraft.expiresAt <= new Date()
    ) {
      return "Pesan transaksi ini sudah pernah diterima, tetapi drafnya tidak lagi aktif. Kirim ulang perintah transaksi sebagai pesan baru.";
    }
    return formatTransactionPreview(previousDraft, confirmationCode);
  }

  const options = await getWhatsAppTransactionOptions(userId);
  const account = findUniqueByName(options.accounts, command.accountName);
  const category = findUniqueByName(
    options.categories.filter((item) => item.type === command.type),
    command.categoryName,
  );

  if (!account) {
    return "Akun tidak ditemukan atau namanya ambigu. Kirim akun untuk melihat akun aktif, lalu tulis nama akun persis.";
  }
  if (!category) {
    const categoryCommand =
      command.type === "income" ? "kategori masuk" : "kategori keluar";
    return `Kategori tidak ditemukan atau namanya ambigu. Kirim ${categoryCommand}, lalu tulis nama kategori persis.`;
  }

  let date: string;
  try {
    date =
      command.occurredAt ?? localDate(await getWhatsAppProfileTimezone(userId));
  } catch (error) {
    if (error instanceof RangeError) {
      return "Zona waktu profil tidak valid. Perbarui zona waktu di halaman Profile Monetra.";
    }
    throw error;
  }

  const parsed = transactionSchema.safeParse({
    type: command.type,
    amount: command.amount,
    accountId: account.id,
    categoryId: category.id,
    description: command.description,
    occurredAt: date,
  });

  if (!parsed.success) {
    if (parsed.error.issues.some((issue) => issue.path[0] === "occurredAt")) {
      return "Tanggal tidak valid. Gunakan format YYYY-MM-DD.";
    }
    return "Nominal tidak valid. Gunakan angka positif dengan maksimal 4 angka desimal, tanpa pemisah ribuan.";
  }
  const occurredAt = new Date(`${parsed.data.occurredAt}T00:00:00.000Z`);

  const pendingResult = await createWhatsAppPendingTransaction(
    userId,
    waId,
    messageId,
    confirmationCode,
    {
      type: command.type,
      amount: parsed.data.amount,
      accountId: account.id,
      categoryId: category.id,
      description: parsed.data.description || undefined,
      occurredAt,
      accountCurrency: account.currency,
    },
  );

  if (pendingResult !== "created") {
    const existingDraft = await getWhatsAppPendingTransactionBySource(
      userId,
      waId,
      messageId,
    );
    if (existingDraft?.status === "confirmed") {
      return "Transaksi dari pesan ini sudah tersimpan.";
    }
    if (
      !existingDraft ||
      existingDraft.status !== "pending" ||
      existingDraft.expiresAt <= new Date()
    ) {
      return "Pesan transaksi ini sudah pernah diterima, tetapi drafnya tidak lagi aktif. Kirim ulang perintah transaksi sebagai pesan baru.";
    }
    return formatTransactionPreview(existingDraft, confirmationCode);
  }

  return formatTransactionPreview(
    {
      type: command.type,
      amount: command.amount,
      accountName: account.name,
      accountCurrency: account.currency,
      categoryName: category.name,
      description: command.description,
      occurredAt,
    },
    confirmationCode,
  );
}

function formatTransactionPreview(
  draft: {
    type: string;
    amount: string;
    accountName: string;
    accountCurrency: string;
    categoryName: string;
    description: string | null | undefined;
    occurredAt: Date;
  },
  confirmationCode: string,
) {
  return [
    "Periksa transaksi sebelum disimpan:",
    `${draft.type === "income" ? "Pemasukan" : "Pengeluaran"}: ${draft.amount} ${draft.accountCurrency}`,
    `Kategori: ${draft.categoryName}`,
    `Akun: ${draft.accountName}`,
    `Tanggal: ${draft.occurredAt.toISOString().slice(0, 10)}`,
    draft.description ? `Catatan: ${draft.description}` : "",
    `Balas konfirmasi ${confirmationCode} dalam 15 menit untuk menyimpan.`,
    `Balas batal ${confirmationCode} untuk membatalkan.`,
  ]
    .filter(Boolean)
    .join("\n");
}

function transactionTypeLabel(type: string) {
  switch (type) {
    case "income":
      return "Pemasukan";
    case "expense":
      return "Pengeluaran";
    case "transfer":
      return "Transfer";
    case "adjustment":
      return "Koreksi saldo";
    default:
      return "Transaksi";
  }
}

function formatTransactionDetails(transaction: WhatsAppTransactionPreview) {
  const accountLabel =
    transaction.type === "transfer"
      ? `Akun: ${transaction.accountName} → ${transaction.destinationAccountName ?? "?"}`
      : `Akun: ${transaction.accountName}`;
  return [
    `${transactionTypeLabel(transaction.type)}: ${formatMoney(transaction.amount, transaction.currency)}`,
    accountLabel,
    transaction.categoryName ? `Kategori: ${transaction.categoryName}` : "",
    transaction.adjustmentDirection
      ? `Arah koreksi: ${transaction.adjustmentDirection === "increase" ? "menambah" : "mengurangi"} saldo`
      : "",
    `Tanggal: ${transaction.occurredAt}`,
    transaction.description ? `Catatan: ${transaction.description}` : "",
    transaction.attachmentCount
      ? `Lampiran: ${transaction.attachmentCount} file`
      : "",
  ]
    .filter(Boolean)
    .join("\n");
}

function formatBudgetDetails(budget: WhatsAppBudgetPreview) {
  return [
    `${budget.name} · ${budget.categoryName}`,
    `Limit: ${formatMoney(budget.amount, budget.currency)}`,
    budget.used !== undefined
      ? `Terpakai: ${formatMoney(budget.used, budget.currency)} · sisa ${formatMoney(budget.remaining ?? "0", budget.currency)} · status ${budget.status ?? "aman"}`
      : "",
    `Periode: ${budget.periodStart} sampai ${budget.periodEnd}`,
  ]
    .filter(Boolean)
    .join("\n");
}

function formatPendingAction(
  action: WhatsAppPendingActionPayload,
  confirmationCode: string,
) {
  const preview = [
    "Periksa perubahan sebelum diterapkan:",
  ];

  if (action.kind === "transaction-create") {
    preview.push(formatTransactionDetails(action.after));
  } else if (action.kind === "transaction-update") {
    preview.push(
      `Sebelum:\n${formatTransactionDetails(action.before)}`,
      `Menjadi:\n${formatTransactionDetails(action.after)}`,
    );
    if (action.attachmentReplacement) {
      preview.push(
        `Lampiran nomor ${action.attachmentReplacement.attachmentNumber} akan diganti dengan foto yang dikirim.`,
      );
    }
  } else if (action.kind === "transaction-delete") {
    preview.push(formatTransactionDetails(action.before));
    if (action.before.attachmentCount) {
      preview.push("Menghapus transaksi juga akan menghapus lampirannya.");
    }
  } else if (action.kind === "budget-create") {
    preview.push(formatBudgetDetails(action.after));
  } else if (action.kind === "budget-update") {
    preview.push(
      `Sebelum:\n${formatBudgetDetails(action.before)}`,
      `Menjadi:\n${formatBudgetDetails(action.after)}`,
    );
  } else {
    preview.push(formatBudgetDetails(action.before));
  }

  preview.push(
    `Balas konfirmasi ${confirmationCode} dalam 15 menit untuk melanjutkan.`,
    `Balas batal ${confirmationCode} untuk membatalkan.`,
  );
  return preview.join("\n");
}

type WhatsAppTransactionRecord = Awaited<
  ReturnType<typeof findWhatsAppTransactionsByReference>
>[number];
type WhatsAppBudgetRecord = Awaited<ReturnType<typeof getBudgets>>[number];

async function createPendingActionReply(
  userId: string,
  waId: string,
  messageId: string,
  action: WhatsAppPendingActionPayload,
): Promise<string> {
  const appSecret = getWhatsAppEnv().appSecret;
  if (!appSecret) {
    throw new Error("WhatsApp app secret is not configured.");
  }
  const confirmationCode = createWhatsAppConfirmationCode(
    messageId,
    appSecret,
  );
  const pending = await createWhatsAppPendingAction(
    userId,
    waId,
    messageId,
    confirmationCode,
    action,
  );

  if (pending.status === "confirmed") {
    return "Perubahan dari pesan ini sudah diterapkan.";
  }
  if (pending.status === "expired") {
    return "Permintaan ini sudah kedaluwarsa. Kirim ulang sebagai pesan baru.";
  }
  return formatPendingAction(pending.action, confirmationCode);
}

async function prepareTransactionInput(
  userId: string,
  command: WhatsAppTransactionCommand,
  fallbackDate: string,
): Promise<
  | { error: string }
  | { input: TransactionInput; transaction: WhatsAppTransactionPreview }
> {
  const options = await getWhatsAppTransactionOptions(userId);
  const account = findUniqueByName(options.accounts, command.accountName);
  const destinationAccount =
    command.type === "transfer" && command.destinationAccountName
      ? findUniqueByName(options.accounts, command.destinationAccountName)
      : null;
  const category =
    (command.type === "income" || command.type === "expense") &&
    command.categoryName
      ? findUniqueByName(
          options.categories.filter((item) => item.type === command.type),
          command.categoryName,
        )
      : null;

  if (!account) {
    return {
      error: "Akun tidak ditemukan atau namanya ambigu. Kirim akun dan gunakan nama akun persis.",
    } as const;
  }
  if (command.type === "transfer" && !destinationAccount) {
    return {
      error: "Akun tujuan tidak ditemukan atau namanya ambigu. Kirim akun dan gunakan nama akun persis.",
    } as const;
  }
  if (
    (command.type === "income" || command.type === "expense") &&
    !category
  ) {
    return {
      error: `Kategori tidak ditemukan atau namanya ambigu. Kirim kategori ${command.type === "income" ? "masuk" : "keluar"} dan gunakan nama persis.`,
    } as const;
  }

  const parsed = transactionSchema.safeParse({
    type: command.type,
    amount: command.amount,
    accountId: account.id,
    destinationAccountId: destinationAccount?.id,
    categoryId: category?.id,
    adjustmentDirection: command.adjustmentDirection,
    description: command.description,
    occurredAt: command.occurredAt ?? fallbackDate,
  });
  if (!parsed.success) {
    return {
      error: parsed.error.issues.some((issue) => issue.path[0] === "occurredAt")
        ? "Tanggal transaksi tidak valid. Gunakan format YYYY-MM-DD."
        : "Data transaksi tidak valid. Gunakan nominal positif dengan maksimal 4 angka desimal.",
    } as const;
  }

  const input: TransactionInput = {
    type: parsed.data.type,
    amount: parsed.data.amount,
    accountId: parsed.data.accountId,
    destinationAccountId: parsed.data.destinationAccountId || undefined,
    categoryId: parsed.data.categoryId || undefined,
    adjustmentDirection:
      parsed.data.adjustmentDirection === ""
        ? undefined
        : parsed.data.adjustmentDirection,
    description: parsed.data.description || undefined,
    occurredAt: new Date(`${parsed.data.occurredAt}T00:00:00.000Z`),
  };

  try {
    await validateTransaction(userId, input);
  } catch (error) {
    if (error instanceof FinanceInputError) {
      return { error: error.message } as const;
    }
    throw error;
  }

  const transaction: WhatsAppTransactionPreview = {
    type: input.type,
    amount: input.amount,
    currency: account.currency,
    accountName: account.name,
    destinationAccountName: destinationAccount?.name,
    categoryName: category?.name,
    adjustmentDirection: input.adjustmentDirection,
    description: input.description,
    occurredAt: parsed.data.occurredAt,
  };

  return { input, transaction } as const;
}

async function handleAdvancedTransactionCreate(
  userId: string,
  waId: string,
  messageId: string,
  command: WhatsAppTransactionCommand,
): Promise<string> {
  if (command.type === "income" || command.type === "expense") {
    if (!command.categoryName) {
      return "Kategori wajib diisi. Gunakan format MASUK/KELUAR dengan nama kategori.";
    }
    return handleDraftCommand(userId, waId, messageId, {
      type: command.type,
      amount: command.amount,
      accountName: command.accountName,
      categoryName: command.categoryName,
      description: command.description,
      occurredAt: command.occurredAt,
    });
  }

  let fallbackDate: string;
  try {
    fallbackDate =
      command.occurredAt ?? localDate(await getWhatsAppProfileTimezone(userId));
  } catch (error) {
    if (error instanceof RangeError) {
      return "Zona waktu profil tidak valid. Perbarui zona waktu di halaman Profile Monetra.";
    }
    throw error;
  }

  const prepared = await prepareTransactionInput(
    userId,
    command,
    fallbackDate,
  );
  if ("error" in prepared) {
    return prepared.error;
  }

  const action: WhatsAppPendingActionPayload = {
    kind: "transaction-create",
    recordId: randomUUID(),
    input: {
      ...prepared.input,
      occurredAt: prepared.input.occurredAt.toISOString(),
    },
    after: prepared.transaction,
  };
  return createPendingActionReply(userId, waId, messageId, action);
}

async function resolveTransactionReference(
  userId: string,
  reference: string,
): Promise<
  | { error: string }
  | { match: WhatsAppTransactionRecord; before: WhatsAppTransactionPreview }
> {
  const matches = await findWhatsAppTransactionsByReference(userId, reference);
  if (!matches.length) {
    return {
      error: "Transaksi tidak ditemukan. Kirim transaksi untuk melihat referensi.",
    } as const;
  }
  if (matches.length > 1) {
    return {
      error: `Referensi ambigu. Gunakan ID lengkap: ${matches.map((item) => item.id).join(" atau ")}`,
    } as const;
  }

  const match = matches.at(0);
  if (!match) {
    return {
      error: "Transaksi tidak ditemukan. Kirim transaksi untuk melihat referensi.",
    } as const;
  }
  const before: WhatsAppTransactionPreview = {
    type: match.type as WhatsAppTransactionPreview["type"],
    amount: match.amount,
    currency: match.currency,
    accountName: match.accountName,
    destinationAccountName: match.destinationAccountName ?? undefined,
    categoryName: match.categoryName ?? undefined,
    adjustmentDirection:
      match.adjustmentDirection === "increase" ||
      match.adjustmentDirection === "decrease"
        ? match.adjustmentDirection
        : undefined,
    description: match.description ?? undefined,
    occurredAt: match.occurredAt.toISOString().slice(0, 10),
    attachmentCount: match.attachmentCount,
  };
  return { match, before } as const;
}

async function handleTransactionUpdate(
  userId: string,
  waId: string,
  messageId: string,
  reference: string,
  command: WhatsAppTransactionCommand,
): Promise<string> {
  const resolved = await resolveTransactionReference(userId, reference);
  if ("error" in resolved) {
    return resolved.error;
  }

  const prepared = await prepareTransactionInput(
    userId,
    command,
    resolved.before.occurredAt,
  );
  if ("error" in prepared) {
    return prepared.error;
  }

  return createPendingActionReply(userId, waId, messageId, {
    kind: "transaction-update",
    transactionId: resolved.match.id,
    input: {
      ...prepared.input,
      occurredAt: prepared.input.occurredAt.toISOString(),
    },
    before: resolved.before,
    after: prepared.transaction,
  });
}

async function handleTransactionDelete(
  userId: string,
  waId: string,
  messageId: string,
  reference: string,
): Promise<string> {
  const resolved = await resolveTransactionReference(userId, reference);
  if ("error" in resolved) {
    return resolved.error;
  }

  return createPendingActionReply(userId, waId, messageId, {
    kind: "transaction-delete",
    transactionId: resolved.match.id,
    before: resolved.before,
  });
}

async function handleAttachmentReplacementRequest(
  userId: string,
  waId: string,
  messageId: string,
  caption: string,
  mediaId: string,
  sourceMimeType: string,
): Promise<string> {
  const command = parseWhatsAppAttachmentReplacementCommand(caption);
  if (!command) {
    return "Tambahkan caption dengan format: ganti lampiran <ref> <nomor>.";
  }
  if (
    sourceMimeType !== "image/jpeg" &&
    sourceMimeType !== "image/png" &&
    sourceMimeType !== "image/webp"
  ) {
    return "Format foto tidak didukung. Kirim JPEG, PNG, atau WebP.";
  }

  const resolved = await resolveTransactionReference(userId, command.reference);
  if ("error" in resolved) return resolved.error;

  const attachments = await getTransactionAttachments(
    userId,
    resolved.match.id,
  );
  const attachment = attachments[command.attachmentNumber - 1];
  if (!attachment) {
    return `Lampiran nomor ${command.attachmentNumber} tidak ditemukan. Kirim transaksi untuk melihat nomor lampirannya.`;
  }
  if (!attachment.mimeType.startsWith("image/")) {
    return "Hanya lampiran gambar yang dapat diganti melalui WhatsApp.";
  }

  const parsed = transactionSchema.safeParse({
    type: resolved.match.type,
    amount: resolved.match.amount,
    accountId: resolved.match.accountId,
    destinationAccountId: resolved.match.destinationAccountId ?? "",
    categoryId: resolved.match.categoryId ?? "",
    adjustmentDirection: resolved.match.adjustmentDirection ?? "",
    description: resolved.match.description ?? "",
    occurredAt: resolved.match.occurredAt.toISOString().slice(0, 10),
  });
  if (!parsed.success) {
    return "Data transaksi tidak lagi valid. Perbarui transaksi di Monetra sebelum mengganti lampirannya.";
  }

  const action: Extract<
    WhatsAppPendingActionPayload,
    { kind: "transaction-update" }
  > = {
    kind: "transaction-update",
    transactionId: resolved.match.id,
    input: {
      type: parsed.data.type,
      amount: parsed.data.amount,
      accountId: parsed.data.accountId,
      destinationAccountId: parsed.data.destinationAccountId || undefined,
      categoryId: parsed.data.categoryId || undefined,
      adjustmentDirection:
        parsed.data.adjustmentDirection === ""
          ? undefined
          : parsed.data.adjustmentDirection,
      description: parsed.data.description || undefined,
      occurredAt: new Date(
        `${parsed.data.occurredAt}T00:00:00.000Z`,
      ).toISOString(),
    },
    before: resolved.before,
    after: resolved.before,
    attachmentReplacement: {
      attachmentId: attachment.id,
      attachmentNumber: command.attachmentNumber,
      previousStorageKey: attachment.storageKey,
      mediaId,
      mimeType: sourceMimeType,
    },
  };
  return createPendingActionReply(userId, waId, messageId, action);
}

async function handleTransactionList(userId: string, month?: string) {
  const filters: { start?: Date; end?: Date; page: number } = { page: 1 };
  if (month) {
    const [year, monthNumber] = month.split("-").map(Number);
    filters.start = new Date(Date.UTC(year, monthNumber - 1, 1));
    filters.end = new Date(Date.UTC(year, monthNumber, 1));
  }
  const transactions = await getTransactions(userId, filters);
  if (!transactions.length) {
    return month
      ? `Tidak ada transaksi pada ${month}.`
      : "Belum ada transaksi. Tambahkan dengan perintah MASUK, KELUAR, TRANSFER, atau KOREKSI.";
  }

  const attachments = await getAttachmentsForTransactions(
    userId,
    transactions.map((transaction) => transaction.id),
  );
  const attachmentNamesByTransaction = new Map<string, string[]>();
  for (const attachment of attachments) {
    const names =
      attachmentNamesByTransaction.get(attachment.transactionId) ?? [];
    names.push(attachment.fileName);
    attachmentNamesByTransaction.set(attachment.transactionId, names);
  }

  const lines = transactions.slice(0, 10).map((transaction) => {
    const identity = `#${transaction.id.slice(0, 8).toUpperCase()}`;
    const detail =
      transaction.type === "transfer"
        ? `${transaction.accountName} → ${transaction.destinationAccountName ?? "?"}`
        : [transaction.categoryName, transaction.accountName]
            .filter(Boolean)
            .join(" · ");
    const attachmentNames =
      attachmentNamesByTransaction.get(transaction.id) ?? [];
    const attachmentLabel = attachmentNames.length
      ? ` · Lampiran: ${attachmentNames
          .map((fileName, index) => {
            const displayName =
              fileName.length > 32 ? `${fileName.slice(0, 29)}...` : fileName;
            return `${index + 1}. ${displayName}`;
          })
          .join(", ")}`
      : "";
    const description =
      transaction.description && transaction.description.length > 80
        ? `${transaction.description.slice(0, 77)}...`
        : transaction.description;
    return `${identity} ${transaction.occurredAt.toISOString().slice(0, 10)} · ${transactionTypeLabel(transaction.type)} ${formatMoney(transaction.amount, transaction.currency)} · ${detail}${description ? ` · ${description}` : ""}${attachmentLabel}`;
  });
  const header = `Transaksi${month ? ` ${month}` : " terbaru"}:`;
  const includedLines: string[] = [];
  let response = header;
  for (const line of lines) {
    if (response.length + line.length + 1 > 3900) {
      includedLines.push("...daftar dipotong.");
      break;
    }
    includedLines.push(line);
    response += `\n${line}`;
  }
  return `${header}\n${includedLines.join("\n")}`;
}

async function resolveBudgetReference(
  userId: string,
  reference: string,
): Promise<
  | { error: string }
  | { match: WhatsAppBudgetRecord; before: WhatsAppBudgetPreview }
> {
  const compactReference = reference.replaceAll("-", "").toLowerCase();
  const budgets = await getBudgets(userId);
  const matches = budgets.filter((budget) =>
    budget.id.replaceAll("-", "").toLowerCase().startsWith(compactReference),
  );

  if (!matches.length) {
    return {
      error: "Budget tidak ditemukan. Kirim budget untuk melihat referensi.",
    } as const;
  }
  if (matches.length > 1) {
    return {
      error: `Referensi ambigu. Gunakan ID lengkap: ${matches.map((item) => item.id).join(" atau ")}`,
    } as const;
  }

  const match = matches.at(0);
  if (!match) {
    return {
      error: "Budget tidak ditemukan. Kirim budget untuk melihat referensi.",
    } as const;
  }
  const before: WhatsAppBudgetPreview = {
    categoryId: match.categoryId,
    categoryName: match.categoryName,
    name: match.name,
    amount: match.amount,
    currency: match.currency,
    periodStart: match.periodStart,
    periodEnd: match.periodEnd,
    used: match.used,
    remaining: match.remaining,
    status: match.status,
  };
  return { match, before } as const;
}

async function prepareBudgetInput(
  userId: string,
  command: WhatsAppBudgetCommand,
): Promise<
  | { error: string }
  | { input: BudgetInput; preview: WhatsAppBudgetPreview }
> {
  const categories = (await getCategories(userId)).filter(
    (category) => category.type === "expense",
  );
  const category = findUniqueByName(categories, command.categoryName);
  if (!category) {
    return {
      error: "Kategori pengeluaran tidak ditemukan atau namanya ambigu. Kirim kategori keluar dan gunakan nama persis.",
    } as const;
  }

  const parsed = budgetSchema.safeParse({
    categoryId: category.id,
    name: command.name,
    amount: command.amount,
    currency: command.currency,
    periodStart: command.periodStart,
    periodEnd: command.periodEnd,
  });
  if (!parsed.success) {
    return {
      error: "Data budget tidak valid. Periksa nominal, mata uang, tanggal, dan batas periode budget di Monetra.",
    } as const;
  }

  const input: BudgetInput = parsed.data;
  const preview: WhatsAppBudgetPreview = {
    ...input,
    categoryName: category.name,
  };
  return { input, preview } as const;
}

async function handleBudgetList(userId: string) {
  const budgets = await getBudgets(userId);
  if (!budgets.length) {
    return "Belum ada budget. Gunakan budget buat untuk menambahkan budget.";
  }

  const lines = budgets.slice(0, 15).map((budget) => {
    const reference = budget.id.slice(0, 8).toUpperCase();
    return `#${reference} ${budget.name} · ${budget.categoryName} · ${formatMoney(budget.used, budget.currency)} / ${formatMoney(budget.amount, budget.currency)} · sisa ${formatMoney(budget.remaining, budget.currency)} · ${budget.status} · ${budget.periodStart}–${budget.periodEnd}`;
  });
  return `Budget:\n${lines.join("\n")}${budgets.length > 15 ? "\n...dan budget lainnya." : ""}`;
}

async function handleBudgetCreate(
  userId: string,
  waId: string,
  messageId: string,
  command: WhatsAppBudgetCommand,
): Promise<string> {
  const prepared = await prepareBudgetInput(userId, command);
  if ("error" in prepared) {
    return prepared.error;
  }

  const action: WhatsAppPendingActionPayload = {
    kind: "budget-create",
    recordId: randomUUID(),
    input: prepared.input,
    after: prepared.preview,
  };
  return createPendingActionReply(userId, waId, messageId, action);
}

async function handleBudgetUpdate(
  userId: string,
  waId: string,
  messageId: string,
  reference: string,
  command: WhatsAppBudgetCommand,
): Promise<string> {
  const resolved = await resolveBudgetReference(userId, reference);
  if ("error" in resolved) {
    return resolved.error;
  }
  const prepared = await prepareBudgetInput(userId, command);
  if ("error" in prepared) {
    return prepared.error;
  }

  return createPendingActionReply(userId, waId, messageId, {
    kind: "budget-update",
    budgetId: resolved.match.id,
    input: prepared.input,
    before: resolved.before,
    after: prepared.preview,
  });
}

async function handleBudgetDelete(
  userId: string,
  waId: string,
  messageId: string,
  reference: string,
): Promise<string> {
  const resolved = await resolveBudgetReference(userId, reference);
  if ("error" in resolved) {
    return resolved.error;
  }

  return createPendingActionReply(userId, waId, messageId, {
    kind: "budget-delete",
    budgetId: resolved.match.id,
    before: resolved.before,
  });
}

function validDateString(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return false;
  }
  const date = new Date(`${value}T00:00:00.000Z`);
  return (
    Number.isFinite(date.getTime()) &&
    date.toISOString().slice(0, 10) === value
  );
}

function formatPreviousPeriod(
  totals: { currency: string; income: string; expenses: string; net: string }[],
) {
  return new Map(totals.map((total) => [total.currency, total]));
}

async function handleInsights(
  userId: string,
  requestedStart?: string,
  requestedEnd?: string,
) {
  let start: string;
  let end: string;
  if (requestedStart && requestedEnd) {
    if (
      !validDateString(requestedStart) ||
      !validDateString(requestedEnd) ||
      requestedStart > requestedEnd
    ) {
      return "Periode insight tidak valid. Gunakan insight YYYY-MM atau insight YYYY-MM-DD|YYYY-MM-DD.";
    }
    start = requestedStart;
    end = requestedEnd;
  } else {
    let anchorDate: string;
    try {
      anchorDate =
        requestedStart ?? localDate(await getWhatsAppProfileTimezone(userId));
    } catch (error) {
      if (error instanceof RangeError) {
        return "Zona waktu profil tidak valid. Perbarui zona waktu di halaman Profile Monetra.";
      }
      throw error;
    }
    if (!validDateString(anchorDate)) {
      return "Periode insight tidak valid. Gunakan format tanggal YYYY-MM-DD.";
    }
    const year = Number(anchorDate.slice(0, 4));
    const month = Number(anchorDate.slice(5, 7));
    start = `${anchorDate.slice(0, 7)}-01`;
    end = new Date(Date.UTC(year, month, 0)).toISOString().slice(0, 10);
  }

  const startDate = new Date(`${start}T00:00:00.000Z`);
  const endExclusive = new Date(`${end}T00:00:00.000Z`);
  endExclusive.setUTCDate(endExclusive.getUTCDate() + 1);
  const dayCount = Math.max(
    1,
    Math.round((endExclusive.getTime() - startDate.getTime()) / 86_400_000),
  );
  const previousStart = new Date(startDate);
  previousStart.setUTCDate(previousStart.getUTCDate() - dayCount);

  const [totals, previousTotals, spending, income, trend, budgets] =
    await Promise.all([
      getReportTotals(userId, startDate, endExclusive),
      getReportTotals(userId, previousStart, startDate),
      getCategorySpending(userId, startDate, endExclusive),
      getCategoryIncome(userId, startDate, endExclusive),
      getCashFlowTrend(userId, startDate, endExclusive, "week"),
      getBudgets(userId),
    ]);
  const previousByCurrency = formatPreviousPeriod(previousTotals);
  const lines = [`Insight ${start} sampai ${end}:`];

  if (!totals.length) {
    lines.push("Belum ada pemasukan atau pengeluaran pada periode ini.");
  } else {
    for (const total of totals) {
      const previous = previousByCurrency.get(total.currency);
      lines.push(
        `${total.currency}: pemasukan ${formatMoney(total.income, total.currency)}, pengeluaran ${formatMoney(total.expenses, total.currency)}, arus kas bersih ${formatMoney(total.net, total.currency)}.`,
        `Rata-rata pengeluaran harian: ${formatMoney(divideMoneyByDays(total.expenses, dayCount), total.currency)}.`,
      );
      if (previous) {
        lines.push(
          `Periode sebelumnya: pemasukan ${formatMoney(previous.income, total.currency)}, pengeluaran ${formatMoney(previous.expenses, total.currency)}.`,
        );
      }
    }
  }

  if (spending.length) {
    lines.push(
      `Pengeluaran terbesar: ${spending
        .slice(0, 3)
        .map((item) => `${item.categoryName} ${formatMoney(item.total, item.currency)}`)
        .join("; ")}.`,
    );
  }
  if (income.length) {
    lines.push(
      `Pemasukan terbesar: ${income
        .slice(0, 3)
        .map((item) => `${item.categoryName} ${formatMoney(item.total, item.currency)}`)
        .join("; ")}.`,
    );
  }
  if (trend.length) {
    lines.push(
      `Tren mingguan: ${trend
        .slice(-4)
        .map(
          (item) =>
            `${item.period} ${item.currency}: +${formatMoney(item.income, item.currency)} / -${formatMoney(item.expenses, item.currency)}`,
        )
        .join("; ")}.`,
    );
  }

  const overlappingBudgets = budgets.filter(
    (budget) => budget.periodStart <= end && budget.periodEnd >= start,
  );
  if (overlappingBudgets.length) {
    lines.push(
      `Budget: ${overlappingBudgets
        .slice(0, 5)
        .map(
          (budget) =>
            `${budget.name} ${formatMoney(budget.used, budget.currency)}/${formatMoney(budget.amount, budget.currency)} (${budget.status})`,
        )
        .join("; ")}.`,
    );
  }

  return lines.join("\n").slice(0, 3500);
}

async function handleLinkedCommand(
  userId: string,
  waId: string,
  messageId: string,
  command: WhatsAppCommand,
  originalMessage: string,
): Promise<string> {
  if (command.kind === "help") {
    return HELP_MESSAGE;
  }

  if (command.kind === "unknown") {
    let agentResult;
    try {
      agentResult = await answerWithGroqAgent(userId, originalMessage);
    } catch (error) {
      const diagnostic =
        error instanceof GroqAgentError
          ? error.diagnostic
          : {
              stage: "agent-runtime",
              errorName: error instanceof Error ? error.name : "UnknownError",
            };
      console.error("Groq WhatsApp agent failed.", diagnostic);
      return "Asisten AI sementara tidak tersedia. Periksa log server untuk kode diagnostik, lalu coba lagi.";
    }

    if (agentResult?.kind === "action") {
      try {
        return await handleLinkedCommand(
          userId,
          waId,
          messageId,
          agentResult.command,
          originalMessage,
        );
      } catch (error) {
        console.error("WhatsApp AI action preview failed.", {
          errorName: error instanceof Error ? error.name : "UnknownError",
        });
        throw error;
      }
    }
    return agentResult?.text ?? HELP_MESSAGE;
  }

  if (command.kind === "link") {
    return "Nomor WhatsApp ini sudah terhubung ke Monetra.";
  }

  if (command.kind === "accounts") {
    const accounts = await getAccounts(userId);
    return accounts.length
      ? `Akun aktif:\n${accounts
          .slice(0, 25)
          .map((account) => `• ${account.name} (${account.currency})`)
          .join("\n")}${accounts.length > 25 ? "\n...dan akun lainnya." : ""}`
      : "Belum ada akun aktif. Tambahkan akun di Monetra terlebih dahulu.";
  }

  if (command.kind === "categories") {
    const categories = await getCategories(userId);
    const matching = categories.filter(
      (category) => category.type === command.type,
    );
    return matching.length
      ? `Kategori ${command.type === "income" ? "pemasukan" : "pengeluaran"}:\n${matching
          .slice(0, 40)
          .map((category) => `• ${category.name}`)
          .join("\n")}${matching.length > 40 ? "\n...dan kategori lainnya." : ""}`
      : "Belum ada kategori yang sesuai.";
  }

  if (command.kind === "transaction-list") {
    return handleTransactionList(userId, command.month);
  }

  if (command.kind === "draft") {
    return handleAdvancedTransactionCreate(userId, waId, messageId, command);
  }

  if (command.kind === "transaction-update") {
    return handleTransactionUpdate(
      userId,
      waId,
      messageId,
      command.reference,
      command.transaction,
    );
  }

  if (command.kind === "transaction-delete") {
    return handleTransactionDelete(
      userId,
      waId,
      messageId,
      command.reference,
    );
  }

  if (command.kind === "budget-list") {
    return handleBudgetList(userId);
  }

  if (command.kind === "budget-create") {
    return handleBudgetCreate(userId, waId, messageId, command.budget);
  }

  if (command.kind === "budget-update") {
    return handleBudgetUpdate(
      userId,
      waId,
      messageId,
      command.reference,
      command.budget,
    );
  }

  if (command.kind === "budget-delete") {
    return handleBudgetDelete(userId, waId, messageId, command.reference);
  }

  if (command.kind === "insights") {
    return handleInsights(userId, command.start, command.end);
  }

  if (command.kind === "cancel") {
    const actionResult = await cancelWhatsAppPendingAction(
      waId,
      command.code,
    );
    if (actionResult === "cancelled") {
      return "Perubahan dibatalkan.";
    }
    if (actionResult === "already-confirmed") {
      return "Perubahan dengan kode tersebut sudah diterapkan dan tidak dapat dibatalkan.";
    }
    if (actionResult !== "not-found") {
      return "Kode pembatalan tidak valid atau sudah kedaluwarsa.";
    }

    const transactionResult = await cancelWhatsAppPendingTransaction(
      waId,
      command.code,
    );
    if (transactionResult === "cancelled") {
      return "Transaksi dibatalkan.";
    }
    return transactionResult === "already-confirmed"
      ? "Transaksi dengan kode tersebut sudah tersimpan dan tidak dapat dibatalkan dari WhatsApp."
      : "Kode pembatalan tidak valid atau sudah kedaluwarsa.";
  }

  if (command.kind === "confirm") {
    try {
      const pendingAction = await getWhatsAppPendingActionByCode(
        waId,
        command.code,
      );
      let actionResult:
        | Awaited<ReturnType<typeof confirmWhatsAppPendingAction>>
        | undefined;

      if (
        pendingAction?.status === "pending" &&
        pendingAction.action.kind === "transaction-update" &&
        pendingAction.action.attachmentReplacement
      ) {
        const replacement = pendingAction.action.attachmentReplacement;
        const downloaded = await downloadWhatsAppImage(replacement.mediaId);
        if (
          downloaded.mimeType !== replacement.mimeType ||
          downloaded.body.byteLength > MAX_ATTACHMENT_BYTES ||
          !hasValidImageSignature(downloaded.body, downloaded.mimeType)
        ) {
          return "Foto tidak valid atau formatnya berubah. Kirim ulang foto dengan format JPEG, PNG, atau WebP.";
        }

        const extension =
          downloaded.mimeType === "image/jpeg"
            ? "jpg"
            : downloaded.mimeType === "image/png"
              ? "png"
              : "webp";
        const fileName = sanitizeAttachmentFileName(
          `whatsapp-image.${extension}`,
        );
        const storageKey = `users/${pendingAction.userId}/transactions/${pendingAction.action.transactionId}/${randomUUID()}-${fileName}`;

        try {
          await uploadAttachmentObject({
            key: storageKey,
            body: downloaded.body,
            contentType: downloaded.mimeType,
          });
        } catch (error) {
          if (error instanceof StorageConfigurationError) {
            return error.message;
          }
          console.error("Failed to upload confirmed WhatsApp image.", {
            errorName: error instanceof Error ? error.name : "UnknownError",
          });
          return "Tidak dapat menyimpan foto saat ini. Coba konfirmasi lagi.";
        }

        try {
          actionResult = await confirmWhatsAppPendingAction(
            waId,
            command.code,
            messageId,
            {
              storageKey,
              fileName,
              mimeType: downloaded.mimeType,
              fileSize: downloaded.body.byteLength,
            },
          );
        } catch (error) {
          try {
            await deleteAttachmentObject(storageKey);
          } catch (cleanupError) {
            console.error(
              "Failed to clean up an uncommitted WhatsApp image.",
              { key: storageKey, error: cleanupError },
            );
          }
          throw error;
        }

        if (actionResult === "confirmed") {
          try {
            await deleteAttachmentObject(replacement.previousStorageKey);
          } catch (error) {
            console.error("Failed to remove replaced WhatsApp image.", {
              key: replacement.previousStorageKey,
              error,
            });
            return "Foto transaksi berhasil diganti, tetapi foto lama belum dapat dihapus dari penyimpanan.";
          }
          return "Foto transaksi berhasil diganti di Monetra.";
        }

        try {
          await deleteAttachmentObject(storageKey);
        } catch (error) {
          console.error("Failed to clean up an unused WhatsApp image.", {
            key: storageKey,
            error,
          });
        }
      } else {
        actionResult = await confirmWhatsAppPendingAction(
          waId,
          command.code,
          messageId,
        );
      }

      if (actionResult === "confirmed") {
        return "Perubahan berhasil diterapkan di Monetra.";
      }
      if (actionResult === "already-confirmed") {
        return "Perubahan dengan kode tersebut sudah diterapkan.";
      }
      if (actionResult === "expired") {
        return "Kode konfirmasi tidak valid atau sudah kedaluwarsa.";
      }
      if (actionResult === "stale") {
        return "Data transaksi atau budget sudah berubah atau tidak ditemukan. Periksa ulang, lalu buat perintah baru.";
      }
      if (actionResult !== "not-found") {
        return "Kode konfirmasi tidak valid.";
      }

      const result = await confirmWhatsAppPendingTransaction(
        waId,
        command.code,
        messageId,
      );
      if (result === "confirmed") {
        return "Transaksi berhasil disimpan di Monetra.";
      }
      if (result === "already-confirmed") {
        return "Transaksi dengan kode tersebut sudah tersimpan.";
      }
      return result === "expired"
        ? "Kode konfirmasi tidak valid atau sudah kedaluwarsa."
        : "Kode konfirmasi tidak valid.";
    } catch (error) {
      if (error instanceof FinanceInputError) {
        return "Akun, kategori, atau budget berubah sebelum konfirmasi. Periksa data lalu buat perintah baru.";
      }
      if (error instanceof WhatsAppMediaError) {
        return "Foto tidak dapat diunduh atau tidak memenuhi batas ukuran 5 MB.";
      }
      if (error instanceof WhatsAppApiError) {
        console.error("WhatsApp image download failed.", {
          status: error.status,
        });
        return "Tidak dapat mengambil foto dari WhatsApp saat ini. Coba lagi nanti.";
      }
      throw error;
    }
  }

  return HELP_MESSAGE;
}

async function handleMessage(message: WhatsAppWebhookMessage) {
  const body = message.text?.body;
  const command = body
    ? parseWhatsAppCommand(body)
    : { kind: "unknown" as const };

  if (command.kind === "link") {
    await sendWhatsAppText(
      message.from,
      await handleLinkCommand(message.from, command.code),
    );
    return;
  }

  const connection = await getWhatsAppConnectionBySender(message.from);
  if (!connection) {
    await sendWhatsAppText(
      message.from,
      "Tautkan nomor ini dari halaman Profile Monetra. Buat kode sekali pakai, lalu kirim hubungkan <kode> ke nomor WhatsApp bisnis Monetra.",
    );
    return;
  }

  if (message.type === "image" && message.image) {
    try {
      await sendWhatsAppTypingIndicator(message.id);
    } catch (error) {
      console.warn("WhatsApp typing indicator failed; continuing to reply.", {
        status: error instanceof WhatsAppApiError ? error.status : undefined,
        errorName: error instanceof Error ? error.name : "UnknownError",
      });
    }

    const reply = await handleAttachmentReplacementRequest(
      connection.userId,
      message.from,
      message.id,
      message.image.caption ?? "",
      message.image.id,
      message.image.mime_type,
    );
    await sendWhatsAppText(message.from, reply);
    return;
  }

  if (message.type !== "text" || !message.text?.body) {
    await sendWhatsAppText(
      message.from,
      "Bot menerima pesan teks dan foto untuk mengganti lampiran transaksi. Kirim bantuan untuk melihat format perintah.",
    );
    return;
  }

  try {
    await sendWhatsAppTypingIndicator(message.id);
  } catch (error) {
    console.warn("WhatsApp typing indicator failed; continuing to reply.", {
      status: error instanceof WhatsAppApiError ? error.status : undefined,
      errorName: error instanceof Error ? error.name : "UnknownError",
    });
  }

  const reply = await handleLinkedCommand(
    connection.userId,
    message.from,
    message.id,
    command,
    body ?? "",
  );
  await sendWhatsAppText(message.from, reply);
}

export async function handleWhatsAppWebhook(
  payload: WhatsAppWebhookPayload,
) {
  const env = getWhatsAppEnv();
  if (!env.configured || !env.phoneNumberId) {
    throw new Error("WhatsApp Cloud API is not configured.");
  }

  for (const entry of payload.entry) {
    for (const change of entry.changes) {
      if (
        change.field !== "messages" ||
        change.value.metadata?.phone_number_id !== env.phoneNumberId
      ) {
        continue;
      }

      for (const message of change.value.messages ?? []) {
        await handleMessage(message);
      }
    }
  }
}
