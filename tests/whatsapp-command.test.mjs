import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
import test from "node:test";
import { parseWhatsAppCommand } from "../src/lib/whatsapp-command.ts";
import {
  createWhatsAppConfirmationCode,
  hashWhatsAppToken,
  verifyMetaWebhookSignature,
  verifyWhatsAppChallenge,
} from "../src/lib/whatsapp-security.ts";
import { whatsappWebhookSchema } from "../src/lib/validators/whatsapp-webhook-schema.ts";

test("parses income and expense drafts without converting money to numbers", () => {
  assert.deepEqual(parseWhatsAppCommand("bantuan"), { kind: "help" });
  assert.deepEqual(parseWhatsAppCommand("help"), { kind: "help" });
  assert.deepEqual(parseWhatsAppCommand("menu"), { kind: "help" });
  assert.deepEqual(
    parseWhatsAppCommand("keluar 1250.2500 | Food | Cash | makan siang"),
    {
      kind: "draft",
      type: "expense",
      amount: "1250.2500",
      categoryName: "Food",
      accountName: "Cash",
      description: "makan siang",
    },
  );
  assert.equal(parseWhatsAppCommand("masuk 100000 | Salary | Bank").type, "income");
  assert.equal(
    parseWhatsAppCommand("konfirmasi 0123456789ABCDEF").kind,
    "confirm",
  );
  assert.equal(
    parseWhatsAppCommand("KONFIRMASI 0123456789ABCDEF").kind,
    "confirm",
  );
});

test("rejects malformed or ambiguous transaction commands", () => {
  assert.equal(parseWhatsAppCommand("keluar 1.000,00 | Food | Cash").kind, "unknown");
  assert.equal(parseWhatsAppCommand("keluar 100 | Food").kind, "unknown");
  assert.equal(
    parseWhatsAppCommand("keluar 100 | Food | Cash | " + "x".repeat(201)).kind,
    "unknown",
  );
});

test("parses all supported transaction types with decimal strings and dates", () => {
  assert.deepEqual(
    parseWhatsAppCommand("transfer 1250.2500 | Bank | Cash | tunai | 2026-12-22"),
    {
      kind: "draft",
      type: "transfer",
      amount: "1250.2500",
      accountName: "Bank",
      destinationAccountName: "Cash",
      description: "tunai",
      occurredAt: "2026-12-22",
    },
  );
  assert.deepEqual(
    parseWhatsAppCommand("koreksi turun 0.5000 | Cash | selisih | 2026-12-22"),
    {
      kind: "draft",
      type: "adjustment",
      amount: "0.5000",
      accountName: "Cash",
      adjustmentDirection: "decrease",
      description: "selisih",
      occurredAt: "2026-12-22",
    },
  );
  assert.equal(
    parseWhatsAppCommand(
      "ubah deadbeef | keluar 25 | Food | Cash | makan | 2026-12-22",
    ).kind,
    "transaction-update",
  );
  assert.deepEqual(
    parseWhatsAppCommand("hapus deadbeef"),
    { kind: "transaction-delete", reference: "deadbeef" },
  );
});

test("parses budget management and insight date range commands", () => {
  assert.deepEqual(
    parseWhatsAppCommand(
      "budget buat | Makan bulanan | Food | 500000.50 | IDR | 2026-12-01 | 2026-12-31",
    ),
    {
      kind: "budget-create",
      budget: {
        name: "Makan bulanan",
        categoryName: "Food",
        amount: "500000.50",
        currency: "IDR",
        periodStart: "2026-12-01",
        periodEnd: "2026-12-31",
      },
    },
  );
  assert.deepEqual(parseWhatsAppCommand("budget"), { kind: "budget-list" });
  assert.deepEqual(parseWhatsAppCommand("budget hapus deadbeef"), {
    kind: "budget-delete",
    reference: "deadbeef",
  });
  assert.equal(
    parseWhatsAppCommand(
      "budget ubah deadbeef | Makan bulanan | Food | 600000 | IDR | 2026-12-01 | 2026-12-31",
    ).kind,
    "budget-update",
  );
  assert.deepEqual(parseWhatsAppCommand("insight 2026-12"), {
    kind: "insights",
    start: "2026-12-01",
  });
  assert.deepEqual(parseWhatsAppCommand("insight 2026-12-01|2026-12-31"), {
    kind: "insights",
    start: "2026-12-01",
    end: "2026-12-31",
  });
  assert.equal(
    parseWhatsAppCommand(
      "budget buat | Invalid | Food | 500000 | rupiah | 2026-12-01 | 2026-12-31",
    ).kind,
    "unknown",
  );
});

test("accepts valid Meta signatures and rejects modified or missing signatures", () => {
  const body = '{"object":"whatsapp_business_account"}';
  const secret = "test-app-secret";
  const rawBody = Buffer.from(body);
  const signature = `sha256=${createHmac("sha256", secret).update(rawBody).digest("hex")}`;

  assert.equal(verifyMetaWebhookSignature(rawBody, signature, secret), true);
  assert.equal(verifyMetaWebhookSignature(Buffer.from(`${body} `), signature, secret), false);
  assert.equal(verifyMetaWebhookSignature(rawBody, null, secret), false);
});

test("compares webhook verification tokens safely and hashes link codes", () => {
  assert.equal(verifyWhatsAppChallenge("expected-token", "expected-token"), true);
  assert.equal(verifyWhatsAppChallenge("wrong-token", "expected-token"), false);
  assert.equal(hashWhatsAppToken("ABC123"), hashWhatsAppToken("ABC123"));
  assert.notEqual(hashWhatsAppToken("ABC123"), "ABC123");
  assert.equal(
    createWhatsAppConfirmationCode("wamid.1", "secret"),
    createWhatsAppConfirmationCode("wamid.1", "secret"),
  );
});

test("validates inbound WhatsApp text messages and sender identifiers", () => {
  const payload = {
    object: "whatsapp_business_account",
    entry: [
      {
        changes: [
          {
            field: "messages",
            value: {
              metadata: { phone_number_id: "123" },
              messages: [
                {
                  id: "wamid.1",
                  from: "628123456789",
                  type: "text",
                  text: { body: "BANTUAN" },
                },
              ],
            },
          },
        ],
      },
    ],
  };
  assert.equal(whatsappWebhookSchema.safeParse(payload).success, true);
  assert.equal(
    whatsappWebhookSchema.safeParse({
      ...payload,
      entry: [
        {
          changes: [
            {
              field: "messages",
              value: {
                metadata: { phone_number_id: "123" },
                messages: [
                  {
                    id: "wamid.2",
                    from: "invalid sender",
                    type: "text",
                    text: { body: "BANTUAN" },
                  },
                ],
              },
            },
          ],
        },
      ],
    }).success,
    false,
  );
});
