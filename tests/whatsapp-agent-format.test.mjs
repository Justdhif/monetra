import assert from "node:assert/strict";
import test from "node:test";
import {
  findWhatsAppAccountNameMatches,
  formatWhatsAppAccountData,
  formatWhatsAppTransactionList,
  selectWhatsAppReadReply,
} from "../src/lib/whatsapp-agent-format.ts";

test("matches only the requested account name without case sensitivity", () => {
  const accounts = [
    { id: "dana-1", name: "Dana" },
    { id: "cash", name: "Cash" },
    { id: "dana-2", name: "Dana Wallet" },
  ];

  assert.deepEqual(findWhatsAppAccountNameMatches(accounts, " dana "), [
    { id: "dana-1", name: "Dana" },
  ]);
  assert.deepEqual(findWhatsAppAccountNameMatches(accounts, "unknown"), []);
});

function transaction(index) {
  return {
    reference: `ref${index}`,
    date: "2026-12-24",
    type: "expense",
    amount: "Rp 60,000",
    detail: "Makan · Cash",
  };
}

test("formats account balances and totals with the shared money formatter", () => {
  const result = formatWhatsAppAccountData([
    { name: "Cash", type: "cash", currency: "IDR", balance: "50000" },
    { name: "Bank", type: "bank", currency: "IDR", balance: "800000" },
    { name: "E-wallet", type: "ewallet", currency: "IDR", balance: "17500" },
  ]);

  assert.deepEqual(result.totalsByCurrency, [
    { currency: "IDR", balance: "Rp 867,500" },
  ]);
  assert.equal(result.accounts[0]?.balance, "Rp 50,000");
  assert.match(result.reply, /Saldo total:\n- IDR: Rp 867,500/);
  assert.match(result.reply, /- Cash \(cash, IDR\): Rp 50,000/);
});

test("sums decimal and negative balances exactly without converting formatted values", () => {
  const result = formatWhatsAppAccountData([
    { name: "A", type: "cash", currency: "IDR", balance: "-10.125" },
    { name: "B", type: "cash", currency: "IDR", balance: "0.025" },
  ]);

  assert.deepEqual(result.totalsByCurrency, [
    { currency: "IDR", balance: "Rp -10.1" },
  ]);
});

test("returns a useful empty state when there are no active accounts", () => {
  assert.equal(formatWhatsAppAccountData([]).reply, "Belum ada akun aktif.");
});

test("uses Monetra's formatted read summary instead of raw model tool JSON", () => {
  assert.equal(
    selectWhatsAppReadReply(
      '{"accounts":[{"name":"Cash","balance":"Rp 100,000"}]}',
      ["Saldo total:\n- IDR: Rp 100,000\n\nRincian akun:\n- Cash (cash, IDR): Rp 100,000"],
    ),
    "Saldo total:\n- IDR: Rp 100,000\n\nRincian akun:\n- Cash (cash, IDR): Rp 100,000",
  );
  assert.equal(selectWhatsAppReadReply("Halo!", []), "Halo!");
});

test("formats zero transactions without an overflow message", () => {
  assert.equal(
    formatWhatsAppTransactionList("Transaksi terbaru:", [], 0),
    "Transaksi terbaru:",
  );
});

test("displays at most ten transactions and reports the exact remainder", () => {
  const tenTransactions = Array.from({ length: 10 }, (_, index) =>
    transaction(index),
  );
  const elevenTransactions = [...tenTransactions, transaction(10)];

  const exactlyTen = formatWhatsAppTransactionList(
    "Transaksi:",
    tenTransactions,
    10,
  );
  assert.equal(exactlyTen.split("\n").length, 11);
  assert.match(exactlyTen.split("\n")[1], /^- #REF0 /);
  assert.doesNotMatch(exactlyTen, /•|→/);
  assert.doesNotMatch(exactlyTen, /transaksi lainnya/);

  const eleven = formatWhatsAppTransactionList(
    "Transaksi:",
    elevenTransactions,
    11,
  );
  assert.equal(eleven.split("\n").length, 12);
  assert.match(eleven, /- \.\.\.dan 1 transaksi lainnya\.$/);

  const thousand = formatWhatsAppTransactionList(
    "Transaksi:",
    tenTransactions,
    1000,
  );
  assert.match(thousand, /- \.\.\.dan 990 transaksi lainnya\.$/);
});

test("formats transfers with an ASCII arrow", () => {
  const result = formatWhatsAppTransactionList(
    "Transaksi:",
    [
      {
        ...transaction(1),
        type: "transfer",
        detail: "Dana -> Cash",
      },
    ],
    1,
  );

  assert.match(result, /^Transaksi:\n- #REF1 .* Dana -> Cash$/);
  assert.doesNotMatch(result, /→|➡️/);
});
