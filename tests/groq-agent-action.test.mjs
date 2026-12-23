import assert from "node:assert/strict";
import test from "node:test";
import { parseGroqProposedAction } from "../src/infrastructure/whatsapp/groq-agent-action.ts";

test("accepts valid natural-language agent action proposals", () => {
  assert.equal(
    parseGroqProposedAction(
      "budget ubah deadbeef | Budget Makan | Food | 500000 | IDR | 2026-12-01 | 2026-12-31",
    )?.kind,
    "budget-update",
  );
  assert.equal(
    parseGroqProposedAction(
      "keluar 25000 | Food | Cash | makan siang",
    )?.kind,
    "draft",
  );
});

test("does not allow the agent to confirm, cancel, or link a WhatsApp action", () => {
  assert.equal(
    parseGroqProposedAction("konfirmasi 0123456789ABCDEF"),
    null,
  );
  assert.equal(
    parseGroqProposedAction("batal 0123456789ABCDEF"),
    null,
  );
  assert.equal(
    parseGroqProposedAction("hubungkan 0123456789abcdef"),
    null,
  );
});

test("accepts supported mutation families without command-scope filtering", () => {
  assert.equal(
    parseGroqProposedAction("budget hapus deadbeef")?.kind,
    "budget-delete",
  );
});

test("rejects malformed or oversized action proposals", () => {
  assert.equal(
    parseGroqProposedAction("budget ubah invalid"),
    null,
  );
  assert.equal(
    parseGroqProposedAction("hapus " + "a".repeat(501)),
    null,
  );
  assert.equal(parseGroqProposedAction("hapus invalid"), null);
  assert.equal(
    parseGroqProposedAction("hapus deadbeef")?.kind,
    "transaction-delete",
  );
});
