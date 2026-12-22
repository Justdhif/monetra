import assert from "node:assert/strict";
import test from "node:test";
import { formatWhatsAppAccountData } from "../src/lib/whatsapp-agent-format.ts";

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
  assert.match(result.reply, /Saldo total:\n• IDR: Rp 867,500/);
  assert.match(result.reply, /Cash \(cash, IDR\): Rp 50,000/);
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
