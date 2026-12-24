import assert from "node:assert/strict";
import test from "node:test";
import { buildWhatsAppConversationMessages } from "../src/lib/whatsapp-conversation-context.ts";

test("keeps follow-up messages after the conversation turn they refer to", () => {
  assert.deepEqual(
    buildWhatsAppConversationMessages(
      [
        {
          userMessage: "Berikan list transaksi kemarin.",
          assistantMessage:
            "Transaksi kemarin, apakah Anda ingin melihat semua akun?",
        },
      ],
      "Iya",
    ),
    [
      { role: "user", content: "Berikan list transaksi kemarin." },
      {
        role: "assistant",
        content:
          "Transaksi kemarin, apakah Anda ingin melihat semua akun?",
      },
      { role: "user", content: "Iya" },
    ],
  );
});
