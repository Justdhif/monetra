import { formatMoney } from "./format-money.ts";

type AccountBalance = {
  name: string;
  type: string;
  currency: string;
  balance: string;
};

export type WhatsAppTransactionListItem = {
  reference: string;
  date: string;
  type: string;
  amount: string;
  detail: string;
  description?: string | null;
  attachmentLabel?: string;
};

const TRANSACTION_LIST_LIMIT = 10;

export function findWhatsAppAccountNameMatches<T extends { name: string }>(
  accounts: T[],
  requestedName: string,
) {
  const normalizedName = requestedName.trim().toLocaleLowerCase("id-ID");
  return accounts.filter(
    (account) =>
      account.name.trim().toLocaleLowerCase("id-ID") === normalizedName,
  );
}

function addMoney(left: string, right: string) {
  const toScaled = (value: string) => {
    const negative = value.startsWith("-");
    const unsigned = negative ? value.slice(1) : value;
    const [whole = "0", fraction = ""] = unsigned.split(".");
    const scaled =
      BigInt(whole) * BigInt(10_000) +
      BigInt(fraction.padEnd(4, "0").slice(0, 4));
    return negative ? -scaled : scaled;
  };
  const scaled = toScaled(left) + toScaled(right);
  const negative = scaled < BigInt(0);
  const absolute = negative ? -scaled : scaled;
  const whole = absolute / BigInt(10_000);
  const fraction = String(absolute % BigInt(10_000))
    .padStart(4, "0")
    .replace(/0+$/, "");
  return `${negative ? "-" : ""}${whole}${fraction ? `.${fraction}` : ""}`;
}

function getTransactionTypeLabel(type: string) {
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

export function formatWhatsAppTransactionList(
  title: string,
  transactions: WhatsAppTransactionListItem[],
  totalCount: number,
) {
  const displayedTransactions = transactions.slice(0, TRANSACTION_LIST_LIMIT);
  const lines = displayedTransactions.map((transaction) => {
    const description =
      transaction.description && transaction.description.length > 80
        ? `${transaction.description.slice(0, 77)}...`
        : transaction.description;
    return `- #${transaction.reference.toUpperCase()} ${transaction.date} · ${getTransactionTypeLabel(transaction.type)} ${transaction.amount} · ${transaction.detail}${description ? ` · ${description}` : ""}${transaction.attachmentLabel ? ` · ${transaction.attachmentLabel}` : ""}`;
  });
  const remainingCount = Math.max(0, totalCount - displayedTransactions.length);
  if (remainingCount) {
    lines.push(`- ...dan ${remainingCount} transaksi lainnya.`);
  }

  return [title, ...lines].join("\n");
}

export function formatWhatsAppAccountData(accounts: AccountBalance[]) {
  const totals = new Map<string, string>();
  for (const account of accounts) {
    totals.set(
      account.currency,
      addMoney(totals.get(account.currency) ?? "0", account.balance),
    );
  }

  const formattedAccounts = accounts.map((account) => ({
    ...account,
    balance: formatMoney(account.balance, account.currency),
  }));
  const totalsByCurrency = [...totals].map(([currency, balance]) => ({
    currency,
    balance: formatMoney(balance, currency),
  }));
  const reply = accounts.length
    ? [
        "Saldo total:",
        ...totalsByCurrency.map(
          (total) => `- ${total.currency}: ${total.balance}`,
        ),
        "",
        "Rincian akun:",
        ...formattedAccounts.map(
          (account) =>
            `- ${account.name} (${account.type}, ${account.currency}): ${account.balance}`,
        ),
      ].join("\n")
    : "Belum ada akun aktif.";

  return {
    accounts: formattedAccounts,
    totalsByCurrency,
    reply,
  };
}

export function selectWhatsAppReadReply(
  modelText: string | undefined,
  toolSummaries: string[],
) {
  return (toolSummaries.length ? toolSummaries.join("\n\n") : modelText)?.slice(
    0,
    3500,
  ) ?? null;
}
