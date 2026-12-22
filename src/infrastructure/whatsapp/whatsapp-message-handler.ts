import "server-only";

import { getWhatsAppEnv } from "@/config/env";
import {
  getCategories,
  getAccounts,
  FinanceInputError,
} from "@/infrastructure/database/repositories/finance-repository";
import {
  cancelWhatsAppPendingTransaction,
  confirmWhatsAppPendingTransaction,
  createWhatsAppPendingTransaction,
  getWhatsAppConnectionBySender,
  getWhatsAppPendingTransactionBySource,
  getWhatsAppProfileTimezone,
  getWhatsAppTransactionOptions,
  linkWhatsAppConnection,
} from "@/infrastructure/database/repositories/whatsapp-repository";
import { sendWhatsAppText } from "@/infrastructure/whatsapp/whatsapp-cloud-api";
import { transactionSchema } from "@/lib/validators/finance-schemas";
import { parseWhatsAppCommand, type WhatsAppCommand } from "@/lib/whatsapp-command";
import { createWhatsAppConfirmationCode } from "@/lib/whatsapp-security";
import type {
  WhatsAppWebhookMessage,
  WhatsAppWebhookPayload,
} from "@/lib/validators/whatsapp-webhook-schema";

const HELP_MESSAGE = [
  "Perintah Monetra:",
  "AKUN — lihat akun aktif",
  "KATEGORI MASUK atau KATEGORI KELUAR — lihat kategori",
  "masuk 5000000 | Salary | Bank | gaji",
  "keluar 25000 | Food | Cash | makan siang",
  "Setiap transaksi perlu dikonfirmasi sebelum disimpan.",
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
  command: Extract<WhatsAppCommand, { kind: "draft" }>,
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
    return "Akun tidak ditemukan atau namanya ambigu. Kirim AKUN untuk melihat akun aktif, lalu tulis nama akun persis.";
  }
  if (!category) {
    const categoryCommand =
      command.type === "income" ? "KATEGORI MASUK" : "KATEGORI KELUAR";
    return `Kategori tidak ditemukan atau namanya ambigu. Kirim ${categoryCommand}, lalu tulis nama kategori persis.`;
  }

  let occurredAt: Date;
  try {
    const timezone = await getWhatsAppProfileTimezone(userId);
    const date = localDate(timezone);
    occurredAt = new Date(`${date}T00:00:00.000Z`);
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
    occurredAt: occurredAt.toISOString().slice(0, 10),
  });

  if (!parsed.success) {
    return "Nominal tidak valid. Gunakan angka positif dengan maksimal 4 angka desimal, tanpa pemisah ribuan.";
  }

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
    `Balas KONFIRMASI ${confirmationCode} dalam 15 menit untuk menyimpan.`,
    `Balas BATAL ${confirmationCode} untuk membatalkan.`,
  ]
    .filter(Boolean)
    .join("\n");
}

async function handleLinkedCommand(
  userId: string,
  waId: string,
  messageId: string,
  command: WhatsAppCommand,
) {
  if (command.kind === "help" || command.kind === "unknown") {
    return HELP_MESSAGE;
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

  if (command.kind === "draft") {
    return handleDraftCommand(userId, waId, messageId, command);
  }

  if (command.kind === "cancel") {
    const result = await cancelWhatsAppPendingTransaction(waId, command.code);
    if (result === "cancelled") {
      return "Transaksi dibatalkan.";
    }
    return result === "already-confirmed"
      ? "Transaksi dengan kode tersebut sudah tersimpan dan tidak dapat dibatalkan dari WhatsApp."
      : "Kode pembatalan tidak valid atau sudah kedaluwarsa.";
  }

  if (command.kind === "confirm") {
    try {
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
        return "Akun atau kategori transaksi berubah sebelum konfirmasi. Buat transaksi baru dari awal.";
      }
      throw error;
    }
  }

  return HELP_MESSAGE;
}

async function handleMessage(message: WhatsAppWebhookMessage) {
  const command = message.text?.body
    ? parseWhatsAppCommand(message.text.body)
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
      "Tautkan nomor ini dari halaman Profile Monetra. Buat kode sekali pakai, lalu kirim HUBUNGKAN <kode> ke nomor WhatsApp bisnis Monetra.",
    );
    return;
  }

  if (message.type !== "text" || !message.text?.body) {
    await sendWhatsAppText(
      message.from,
      "Saat ini bot hanya menerima pesan teks. Kirim BANTUAN untuk melihat format perintah.",
    );
    return;
  }

  const reply = await handleLinkedCommand(
    connection.userId,
    message.from,
    message.id,
    command,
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
