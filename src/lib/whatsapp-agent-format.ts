import { formatMoney } from "./format-money.ts";

type AccountBalance = {
  name: string;
  type: string;
  currency: string;
  balance: string;
};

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
          (total) => `• ${total.currency}: ${total.balance}`,
        ),
        "",
        "Rincian akun:",
        ...formattedAccounts.map(
          (account) =>
            `• ${account.name} (${account.type}, ${account.currency}): ${account.balance}`,
        ),
      ].join("\n")
    : "Belum ada akun aktif.";

  return {
    accounts: formattedAccounts,
    totalsByCurrency,
    reply,
  };
}
