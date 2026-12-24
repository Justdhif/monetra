export type WhatsAppTransactionCommand = {
  type: "income" | "expense" | "transfer" | "adjustment";
  amount: string;
  accountName: string;
  categoryName?: string;
  budgetName?: string;
  destinationAccountName?: string;
  adjustmentDirection?: "increase" | "decrease";
  description?: string;
  occurredAt?: string;
};

export type WhatsAppBudgetCommand = {
  budgetType: "category" | "transaction";
  name: string;
  categoryName?: string;
  amount: string;
  currency: string;
  periodStart: string;
  periodEnd: string;
};

export type WhatsAppCommand =
  | { kind: "help" }
  | { kind: "accounts" }
  | { kind: "categories"; type: "income" | "expense" }
  | { kind: "transaction-list"; month?: string }
  | { kind: "transaction-delete"; reference: string }
  | {
      kind: "transaction-update";
      reference: string;
      transaction: WhatsAppTransactionCommand;
    }
  | { kind: "budget-list" }
  | { kind: "budget-delete"; reference: string }
  | { kind: "budget-create"; budget: WhatsAppBudgetCommand }
  | {
      kind: "budget-update";
      reference: string;
      budget: WhatsAppBudgetCommand;
    }
  | { kind: "insights"; start?: string; end?: string }
  | { kind: "link"; code: string }
  | { kind: "confirm"; code: string }
  | { kind: "cancel"; code: string }
  | ({ kind: "draft" } & WhatsAppTransactionCommand)
  | { kind: "unknown" };

export function isWhatsAppProfileRequest(input: string) {
  return /\b(?:profile|profil)\b/i.test(input);
}

export function parseWhatsAppProfileMenuReply(value: string): WhatsAppCommand | null {
  switch (value) {
    case "profile:transactions":
      return { kind: "transaction-list" };
    case "profile:budgets":
      return { kind: "budget-list" };
    case "profile:accounts":
      return { kind: "accounts" };
    default:
      return null;
  }
}

export type WhatsAppTransactionListScope =
  | "today"
  | "yesterday"
  | "this-month"
  | "all";

export function parseWhatsAppTransactionListScope(
  input: string,
): WhatsAppTransactionListScope | null {
  if (!/\b(?:transaksi|pengeluaran|pemasukan|transfer|koreksi)\b/i.test(input)) {
    return null;
  }

  const hasListIntent =
    /\b(?:lihat|melihat|tampilkan|tunjukkan|cek|daftar|list|riwayat|history|show|berikan)\b/i.test(
      input,
    );
  const asksForAll =
    /\b(?:semua|seluruh)\b/i.test(input);
  if (
    /\b(?:hari ini|today)\b/i.test(input) &&
    (hasListIntent || asksForAll)
  ) {
    return "today";
  }
  if (
    /\b(?:kemarin|yesterday)\b/i.test(input) &&
    (hasListIntent || asksForAll)
  ) {
    return "yesterday";
  }
  if (
    /\b(?:bulan ini|this month)\b/i.test(input) &&
    (hasListIntent || /^\s*(?:(?:semua|seluruh)\s+)?transaksi\s+(?:bulan ini|this month)\s*[.!?]*\s*$/i.test(input))
  ) {
    return "this-month";
  }
  if (
    /\b(?:semua|seluruh)\s+(?:daftar\s+)?(?:transaksi|pengeluaran|pemasukan|transfer|koreksi)\b/i.test(
      input,
    ) &&
    (hasListIntent || /\b(?:akun saya|transaksi saya)\b/i.test(input))
  ) {
    return "all";
  }

  return null;
}

export type WhatsAppInboundMessage =
  | { kind: "connect"; code: string }
  | { kind: "invalid-connect" }
  | { kind: "free-text"; text: string };

export function parseWhatsAppInboundMessage(
  message: string,
): WhatsAppInboundMessage {
  const input = message.trim();
  const connectMatch = input.match(/^\.connect\s+([a-f0-9]{16})$/i);
  if (connectMatch) {
    return { kind: "connect", code: connectMatch[1].toUpperCase() };
  }
  if (/^\.connect(?:\s|$)/i.test(input)) {
    return { kind: "invalid-connect" };
  }
  return { kind: "free-text", text: input };
}

export function parseWhatsAppActionButtonId(value: string) {
  const match = value.match(/^(confirm|reject):([a-f0-9]{16})$/i);
  if (!match) return null;

  const action = match[1].toLocaleLowerCase("en-US");
  if (action !== "confirm" && action !== "reject") return null;

  return {
    action,
    code: match[2].toUpperCase(),
  };
}

const amountPattern = "\\d{1,15}(?:\\.\\d{1,4})?";
const referencePattern =
  "(?:[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}|[a-f0-9]{8,32})";
const datePattern = /^\d{4}-\d{2}-\d{2}$/;

export function parseWhatsAppAttachmentReplacementCommand(input: string) {
  const match = input
    .trim()
    .match(
      new RegExp(
        `^ganti\\s+lampiran\\s+(${referencePattern})\\s+([1-3])$`,
        "i",
      ),
    );
  if (!match) return null;

  return {
    reference: match[1],
    attachmentNumber: Number(match[2]),
  };
}

const attachmentActionPattern =
  /\b(?:tambah(?:kan|i)?|menambah(?:kan)?|lampir(?:kan)?|melampir(?:kan)?|pasang|ganti|ubah|replace|attach|add)\b/i;
const attachmentTargetPattern =
  /\b(?:foto|gambar|lampiran|bukti|struk)(?:nya)?\b/i;

function parseWhatsAppAmount(input: string): string | undefined {
  const withoutReference = input.replace(
    new RegExp(
      `(?:#\\s*|\\b(?:ref(?:erensi)?|id)\\s*)${referencePattern}|[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}`,
      "gi",
    ),
    " ",
  );
  const amountExpression =
    "(\\d{1,3}(?:[.,]\\d{3})+|\\d+(?:[.,]\\d{1,4})?)\\s*(ribu|rb|k|juta|jt)?";
  const markedAmount = withoutReference.match(
    new RegExp(
      `\\b(?:senilai|sebesar|nominal(?:nya)?|jumlah(?:nya)?)\\s*(?:rp\\.?\\s*)?${amountExpression}\\b`,
      "i",
    ),
  );
  const currencyAmount = withoutReference.match(
    new RegExp(`\\brp\\.?\\s*${amountExpression}\\b`, "i"),
  );
  const allAmounts = Array.from(
    withoutReference.matchAll(new RegExp(`${amountExpression}\\b`, "gi")),
  );
  const amountsWithUnit = allAmounts.filter((amount) => amount[2]);
  const match =
    markedAmount ??
    currencyAmount ??
    (amountsWithUnit.length === 1
      ? amountsWithUnit[0]
      : amountsWithUnit.length > 1
        ? undefined
        : allAmounts.length === 1
          ? allAmounts[0]
          : undefined);
  if (!match) return undefined;

  const rawAmount = match[1];
  const multiplier =
    match[2]?.toLocaleLowerCase("id-ID") === "juta" ||
    match[2]?.toLocaleLowerCase("id-ID") === "jt"
      ? BigInt(1_000_000)
      : match[2]
        ? BigInt(1_000)
        : BigInt(1);
  const isGroupedAmount = /^\d{1,3}(?:[.,]\d{3})+$/.test(rawAmount);
  const normalizedAmount = isGroupedAmount
    ? rawAmount.replace(/[.,]/g, "")
    : rawAmount.replace(",", ".");
  const [whole = "0", fraction = ""] = normalizedAmount.split(".");
  if (!/^\d+$/.test(whole) || !/^\d*$/.test(fraction) || fraction.length > 4) {
    return undefined;
  }

  const scale = BigInt(10) ** BigInt(fraction.length);
  const scaledAmount = BigInt(`${whole}${fraction}`) * multiplier;
  const wholeAmount = scaledAmount / scale;
  if (wholeAmount <= BigInt(0) || wholeAmount.toString().length > 15) {
    return undefined;
  }
  const fractionAmount = (scaledAmount % scale)
    .toString()
    .padStart(fraction.length, "0")
    .replace(/0+$/, "");

  return `${wholeAmount}${fractionAmount ? `.${fractionAmount}` : ""}`;
}

export function parseWhatsAppNaturalLanguageTransfer(
  input: string,
): WhatsAppCommand | null {
  const message = input.trim().replace(/[.!?]+\s*$/, "");
  const actionMatch = message.match(
    /^(?:(?:tolong|bisa|silakan)\s+)*(?:transfer|pindahkan|memindahkan|pindahin|kirim)\b/i,
  );
  if (!actionMatch) return null;

  const remaining = message
    .slice(actionMatch[0].length)
    .trim()
    .replace(/^(?:sebesar|senilai)\s+/i, "");
  const amountMatch = remaining.match(
    /^(?:rp\.?\s*)?(\d{1,3}(?:[.,]\d{3})+|\d+(?:[.,]\d{1,4})?)(?:\s*(ribu|rb|k|juta|jt))?(?=\s|$)\s*/i,
  );
  if (!amountMatch) return null;

  const amount = parseWhatsAppAmount(amountMatch[0]);
  const accountMatch = remaining
    .slice(amountMatch[0].length)
    .trim()
    .match(/^(?:dari|from)\s+(.+?)\s+(?:ke|to)\s+(.+)$/i);
  const accountName = accountMatch?.[1]?.trim();
  const destinationAccountName = accountMatch?.[2]?.trim();
  if (
    !amount ||
    !accountName ||
    !destinationAccountName ||
    accountName.length > 80 ||
    destinationAccountName.length > 80
  ) {
    return null;
  }

  return {
    kind: "draft",
    type: "transfer",
    amount,
    accountName,
    destinationAccountName,
  };
}

export function parseWhatsAppAttachmentIntent(
  input: string,
  hasImageContext = false,
) {
  const replacement = parseWhatsAppAttachmentReplacementCommand(input);
  if (replacement) {
    return {
      operation: "replace" as const,
      reference: replacement.reference,
      attachmentNumber: replacement.attachmentNumber,
    };
  }
  const explicitReference = input.match(
    new RegExp(
      `(?:#\\s*|\\b(?:ref(?:erensi)?|id)\\s*)(${referencePattern})`,
      "i",
    ),
  );
  const bareReference = input
    .trim()
    .match(new RegExp(`^(${referencePattern})$`, "i"));
  const referenceMatch = explicitReference ?? bareReference;
  const transactionType: "income" | "expense" | undefined =
    /\b(?:income|pemasukan|pendapatan|penerimaan|masuk)\b/i.test(input)
      ? "income"
      : /\b(?:expense|pengeluaran|belanja|bayar|beli|keluar)\b/i.test(input)
        ? "expense"
        : undefined;
  const amount = parseWhatsAppAmount(input);
  const explicitAttachmentIntent =
    attachmentActionPattern.test(input) && attachmentTargetPattern.test(input);
  const contextualTransactionDetails =
    hasImageContext &&
    ((transactionType !== undefined && amount !== undefined) ||
      referenceMatch !== null);
  if (!explicitAttachmentIntent && !contextualTransactionDetails) return null;

  return {
    operation: /\b(?:ganti|ubah|replace)\b/i.test(input)
      ? ("replace" as const)
      : ("add" as const),
    reference: referenceMatch?.[1],
    transactionType,
    amount,
  };
}

export function isWhatsAppAttachmentRequest(input: string) {
  return parseWhatsAppAttachmentIntent(input) !== null;
}

export function isWhatsAppPhotoAttachmentRequest(input: string) {
  if (isWhatsAppAttachmentRequest(input)) return true;
  return (
    parseWhatsAppAttachmentIntent(input, true) !== null &&
    /\b(?:tambah(?:kan|i)?|menambah(?:kan)?)\b.*\bke\s+transaksi\b/i.test(
      input,
    )
  );
}

export function isWhatsAppMediaTranscriptionRequest(input: string) {
  return /\b(?:transkrip(?:si(?:kan)?|kan)?|transcribe|scan|ocr|struk|nota|receipt|screenshot|voice[\s-]?note|rekaman|baca(?:kan)?\s+(?:struk|nota|foto|gambar|screenshot|audio|file)|catat(?:kan)?\s+(?:transaksi|ini)|proses(?:kan)?\s+(?:file|foto|gambar|audio))\b/i.test(
    input,
  );
}

function parseTransactionEntry(
  input: string,
): WhatsAppTransactionCommand | null {
  const fields = input.split("|").map((field) => field.trim());
  const header = fields.shift() ?? "";
  const date = datePattern.test(fields.at(-1) ?? "") ? fields.pop() : undefined;
  const transactionMatch = header.match(
    new RegExp(`^(masuk|keluar|transfer)\\s+(${amountPattern})$`, "i"),
  );
  const adjustmentMatch = header.match(
    new RegExp(`^koreksi\\s+(naik|turun)\\s+(${amountPattern})$`, "i"),
  );

  if (transactionMatch) {
    const transactionType = transactionMatch[1].toLocaleLowerCase("id-ID");
    const amount = transactionMatch[2];
    if (transactionType === "transfer") {
      if (
        fields.length < 2 ||
        fields.length > 3 ||
        !fields[0] ||
        fields[0].length > 80 ||
        !fields[1] ||
        fields[1].length > 80 ||
        (fields[2]?.length ?? 0) > 200
      ) {
        return null;
      }

      return {
        type: "transfer",
        amount,
        accountName: fields[0],
        destinationAccountName: fields[1],
        description:
          fields[2] && fields[2] !== "-" ? fields[2] : undefined,
        ...(date ? { occurredAt: date } : {}),
      };
    }

    if (
      fields.length < 2 ||
      fields.length > 4 ||
      !fields[0] ||
      fields[0].length > 60 ||
      !fields[1] ||
      fields[1].length > 80 ||
      (fields[2]?.length ?? 0) > 200 ||
      (fields[3]?.length ?? 0) > 80
    ) {
      return null;
    }

    return {
      type: transactionType === "masuk" ? "income" : "expense",
      amount,
      categoryName: fields[0],
      accountName: fields[1],
      description:
        fields[2] && fields[2] !== "-" ? fields[2] : undefined,
      budgetName: fields[3] || undefined,
      ...(date ? { occurredAt: date } : {}),
    };
  }

  if (adjustmentMatch) {
    if (
      fields.length < 1 ||
      fields.length > 2 ||
      !fields[0] ||
      fields[0].length > 80 ||
      (fields[1]?.length ?? 0) > 200
    ) {
      return null;
    }

    return {
      type: "adjustment",
      amount: adjustmentMatch[2],
      accountName: fields[0],
      adjustmentDirection:
        adjustmentMatch[1].toLocaleLowerCase("id-ID") === "naik"
          ? "increase"
          : "decrease",
      description: fields[1] || undefined,
      ...(date ? { occurredAt: date } : {}),
    };
  }

  return null;
}

function parseBudgetFields(input: string): WhatsAppBudgetCommand | null {
  const fields = input.split("|").map((field) => field.trim());
  const hasType = fields.length === 7;
  if (!hasType && fields.length !== 6) {
    return null;
  }

  const [budgetType, name, categoryName, amount, currency, periodStart, periodEnd] =
    hasType ? fields : ["category", ...fields];
  if (budgetType !== "category" && budgetType !== "transaction") return null;
  const normalizedCategory = categoryName === "-" ? "" : categoryName;
  if (
    !name ||
    name.length > 80 ||
    (budgetType === "category" &&
      (!normalizedCategory || normalizedCategory.length > 60)) ||
    (budgetType === "transaction" && normalizedCategory) ||
    !new RegExp(`^${amountPattern}$`).test(amount) ||
    !/^[A-Za-z]{3}$/.test(currency) ||
    !datePattern.test(periodStart) ||
    !datePattern.test(periodEnd)
  ) {
    return null;
  }

  return {
    budgetType,
    name,
    categoryName: normalizedCategory || undefined,
    amount,
    currency: currency.toUpperCase(),
    periodStart,
    periodEnd,
  };
}

export function parseWhatsAppCommandBody(message: string): WhatsAppCommand {
  const input = message.trim();
  const normalized = input.toLocaleLowerCase("id-ID");

  if (["bantuan", "menu", "help"].includes(normalized)) {
    return { kind: "help" };
  }

  if (normalized === "akun") {
    return { kind: "accounts" };
  }

  const categoriesMatch = normalized.match(/^kategori\s+(masuk|keluar)$/);
  if (categoriesMatch) {
    return {
      kind: "categories",
      type: categoriesMatch[1] === "masuk" ? "income" : "expense",
    };
  }

  const linkMatch = input.match(/^(?:hubungkan|link)\s+([a-f0-9]{16})$/i);
  if (linkMatch) {
    return { kind: "link", code: linkMatch[1].toUpperCase() };
  }

  const confirmMatch = input.match(
    /^(?:konfirmasi|confirm)\s+([a-f0-9]{16})$/i,
  );
  if (confirmMatch) {
    return { kind: "confirm", code: confirmMatch[1].toUpperCase() };
  }

  const cancelMatch = input.match(/^(?:batal|cancel)\s+([a-f0-9]{16})$/i);
  if (cancelMatch) {
    return { kind: "cancel", code: cancelMatch[1].toUpperCase() };
  }

  const transactionListMatch = input.match(/^transaksi(?:\s+(\d{4}-\d{2}))?$/i);
  if (transactionListMatch) {
    const month = transactionListMatch[1];
    if (
      month &&
      Number(month.slice(5, 7)) > 0 &&
      Number(month.slice(5, 7)) < 13
    ) {
      return { kind: "transaction-list", month };
    }
    return month ? { kind: "unknown" } : { kind: "transaction-list" };
  }

  const transactionDeleteMatch = input.match(
    new RegExp(`^hapus\\s+(${referencePattern})$`, "i"),
  );
  if (transactionDeleteMatch) {
    return {
      kind: "transaction-delete",
      reference: transactionDeleteMatch[1],
    };
  }

  const transactionUpdateMatch = input.match(
    new RegExp(`^ubah\\s+(${referencePattern})\\s*\\|\\s*(.+)$`, "i"),
  );
  if (transactionUpdateMatch) {
    const transaction = parseTransactionEntry(transactionUpdateMatch[2]);
    return transaction
      ? {
          kind: "transaction-update",
          reference: transactionUpdateMatch[1],
          transaction,
        }
      : { kind: "unknown" };
  }

  if (normalized === "budget") {
    return { kind: "budget-list" };
  }

  const budgetDeleteMatch = input.match(
    new RegExp(`^budget\\s+hapus\\s+(${referencePattern})$`, "i"),
  );
  if (budgetDeleteMatch) {
    return {
      kind: "budget-delete",
      reference: budgetDeleteMatch[1],
    };
  }

  const budgetCreateMatch = input.match(/^budget\s+buat\s*\|\s*(.+)$/i);
  if (budgetCreateMatch) {
    const budget = parseBudgetFields(budgetCreateMatch[1]);
    return budget ? { kind: "budget-create", budget } : { kind: "unknown" };
  }

  const budgetUpdateMatch = input.match(
    new RegExp(`^budget\\s+ubah\\s+(${referencePattern})\\s*\\|\\s*(.+)$`, "i"),
  );
  if (budgetUpdateMatch) {
    const budget = parseBudgetFields(budgetUpdateMatch[2]);
    return budget
      ? {
          kind: "budget-update",
          reference: budgetUpdateMatch[1],
          budget,
        }
      : { kind: "unknown" };
  }

  if (normalized === "insight" || normalized === "insights") {
    return { kind: "insights" };
  }

  const insightMonthMatch = input.match(/^insights?\s+(\d{4}-\d{2})$/i);
  if (insightMonthMatch) {
    const month = Number(insightMonthMatch[1].slice(5, 7));
    return month > 0 && month < 13
      ? { kind: "insights", start: `${insightMonthMatch[1]}-01` }
      : { kind: "unknown" };
  }

  const insightRangeMatch = input.match(
    /^insights?\s+(\d{4}-\d{2}-\d{2})\s*\|\s*(\d{4}-\d{2}-\d{2})$/i,
  );
  if (insightRangeMatch) {
    return {
      kind: "insights",
      start: insightRangeMatch[1],
      end: insightRangeMatch[2],
    };
  }

  const transaction = parseTransactionEntry(input);
  if (transaction) {
    return { kind: "draft", ...transaction };
  }

  return { kind: "unknown" };
}

export function parseWhatsAppActionCommand(message: string): WhatsAppCommand {
  return parseWhatsAppCommandBody(message);
}
