export type WhatsAppTransactionCommand = {
  type: "income" | "expense" | "transfer" | "adjustment";
  amount: string;
  accountName: string;
  categoryName?: string;
  destinationAccountName?: string;
  adjustmentDirection?: "increase" | "decrease";
  description?: string;
  occurredAt?: string;
};

export type WhatsAppBudgetCommand = {
  name: string;
  categoryName: string;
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
const referencePattern = "(?:[a-f0-9]{8,32}|[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12})";
const datePattern = /^\d{4}-\d{2}-\d{2}$/;

export function parseWhatsAppAttachmentReplacementCommand(input: string) {
  const match = input.trim().match(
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

function parseTransactionEntry(input: string): WhatsAppTransactionCommand | null {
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
        description: fields[2] || undefined,
        ...(date ? { occurredAt: date } : {}),
      };
    }

    if (
      fields.length < 2 ||
      fields.length > 3 ||
      !fields[0] ||
      fields[0].length > 60 ||
      !fields[1] ||
      fields[1].length > 80 ||
      (fields[2]?.length ?? 0) > 200
    ) {
      return null;
    }

    return {
      type: transactionType === "masuk" ? "income" : "expense",
      amount,
      categoryName: fields[0],
      accountName: fields[1],
      description: fields[2] || undefined,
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
  if (fields.length !== 6) {
    return null;
  }

  const [name, categoryName, amount, currency, periodStart, periodEnd] = fields;
  if (
    !name ||
    name.length > 80 ||
    !categoryName ||
    categoryName.length > 60 ||
    !new RegExp(`^${amountPattern}$`).test(amount) ||
    !/^[A-Za-z]{3}$/.test(currency) ||
    !datePattern.test(periodStart) ||
    !datePattern.test(periodEnd)
  ) {
    return null;
  }

  return {
    name,
    categoryName,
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
    if (month && Number(month.slice(5, 7)) > 0 && Number(month.slice(5, 7)) < 13) {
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
