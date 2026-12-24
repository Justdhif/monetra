import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
import test from "node:test";
import {
  isWhatsAppAttachmentRequest,
  isWhatsAppMediaTranscriptionRequest,
  isWhatsAppPhotoAttachmentRequest,
  isWhatsAppProfileRequest,
  parseWhatsAppAttachmentIntent,
  parseWhatsAppAttachmentReplacementCommand,
  parseWhatsAppActionButtonId,
  parseWhatsAppActionCommand,
  parseWhatsAppInboundMessage,
  parseWhatsAppNaturalLanguageTransfer,
  parseWhatsAppProfileMenuReply,
  parseWhatsAppTransactionListScope,
} from "../src/lib/whatsapp-command.ts";
import {
  createWhatsAppConfirmationCode,
  hashWhatsAppToken,
  verifyMetaWebhookSignature,
  verifyWhatsAppChallenge,
} from "../src/lib/whatsapp-security.ts";
import { whatsappWebhookSchema } from "../src/lib/validators/whatsapp-webhook-schema.ts";
import { hasValidImageSignature } from "../src/lib/validators/attachment-validation.ts";
import {
  hasValidWhatsAppAudioSignature,
  isSupportedWhatsAppAudioMimeType,
  normalizeWhatsAppMediaMimeType,
} from "../src/lib/validators/whatsapp-media-validation.ts";
import { getWhatsAppTransactionListRange } from "../src/lib/whatsapp-transaction-date-range.ts";

test("parses internal transaction proposals without converting money to numbers", () => {
  assert.deepEqual(parseWhatsAppActionCommand("bantuan"), { kind: "help" });
  assert.deepEqual(parseWhatsAppActionCommand("help"), { kind: "help" });
  assert.deepEqual(
    parseWhatsAppActionCommand("keluar 1250.2500 | Food | Cash | makan siang"),
    {
      kind: "draft",
      type: "expense",
      amount: "1250.2500",
      categoryName: "Food",
      accountName: "Cash",
      description: "makan siang",
    },
  );
  assert.equal(
    parseWhatsAppActionCommand("masuk 100000 | Salary | Bank").type,
    "income",
  );
  assert.equal(
    parseWhatsAppActionCommand("hubungkan 0123456789abcdef").kind,
    "link",
  );
  assert.equal(
    parseWhatsAppActionCommand("konfirmasi 0123456789ABCDEF").kind,
    "confirm",
  );
  assert.equal(
    parseWhatsAppActionCommand("KONFIRMASI 0123456789ABCDEF").kind,
    "confirm",
  );
});

test("rejects malformed or ambiguous internal transaction proposals", () => {
  assert.equal(
    parseWhatsAppActionCommand("keluar 1.000,00 | Food | Cash").kind,
    "unknown",
  );
  assert.equal(
    parseWhatsAppActionCommand("keluar 100 | Food").kind,
    "unknown",
  );
  assert.equal(
    parseWhatsAppActionCommand(
      "keluar 100 | Food | Cash | " + "x".repeat(201),
    ).kind,
    "unknown",
  );
});

test("keeps WhatsApp transaction list reads within the explicitly requested period", () => {
  assert.equal(
    parseWhatsAppTransactionListScope(
      "saya ingin melihat semua transaksi hari ini aja",
    ),
    "today",
  );
  assert.equal(
    parseWhatsAppTransactionListScope("tolong lihat transaksi kemarin"),
    "yesterday",
  );
  assert.equal(
    parseWhatsAppTransactionListScope("berikan list transaksi kemarin"),
    "yesterday",
  );
  assert.equal(
    parseWhatsAppTransactionListScope("transaksi bulan ini"),
    "this-month",
  );
  assert.equal(
    parseWhatsAppTransactionListScope("seluruh transaksi akun saya"),
    "all",
  );
  assert.equal(
    parseWhatsAppTransactionListScope("catat transaksi hari ini"),
    null,
  );
  assert.equal(
    parseWhatsAppTransactionListScope("lihat saldo akun saya"),
    null,
  );
});

test("recognizes profile requests and maps only known profile menu selections", () => {
  assert.equal(isWhatsAppProfileRequest("profile akun saya"), true);
  assert.equal(isWhatsAppProfileRequest("tolong tampilkan profil"), true);
  assert.equal(isWhatsAppProfileRequest("lihat semua transaksi"), false);
  assert.deepEqual(parseWhatsAppProfileMenuReply("profile:transactions"), {
    kind: "transaction-list",
  });
  assert.deepEqual(parseWhatsAppProfileMenuReply("profile:budgets"), {
    kind: "budget-list",
  });
  assert.deepEqual(parseWhatsAppProfileMenuReply("profile:accounts"), {
    kind: "accounts",
  });
  assert.equal(parseWhatsAppProfileMenuReply("profile:other-user"), null);
});

test("parses clear natural-language transfer requests without relying on the agent", () => {
  assert.deepEqual(
    parseWhatsAppNaturalLanguageTransfer(
      "tolong transfer 110 ribu dari dana ke cash",
    ),
    {
      kind: "draft",
      type: "transfer",
      amount: "110000",
      accountName: "dana",
      destinationAccountName: "cash",
    },
  );
  assert.deepEqual(
    parseWhatsAppNaturalLanguageTransfer(
      "pindahkan Rp 1.250.000 dari rekening utama ke tabungan",
    ),
    {
      kind: "draft",
      type: "transfer",
      amount: "1250000",
      accountName: "rekening utama",
      destinationAccountName: "tabungan",
    },
  );
  assert.equal(parseWhatsAppNaturalLanguageTransfer("berapa saldo transfer"), null);
  assert.equal(
    parseWhatsAppNaturalLanguageTransfer("transfer 100 ribu ke cash"),
    null,
  );
});

test("builds transaction date boundaries in the user's timezone", () => {
  const jakartaRange = getWhatsAppTransactionListRange(
    "today",
    "Asia/Jakarta",
    "2026-12-23",
  );
  assert.equal(jakartaRange.start.toISOString(), "2026-12-22T17:00:00.000Z");
  assert.equal(jakartaRange.end.toISOString(), "2026-12-23T17:00:00.000Z");
  assert.equal(jakartaRange.label, "hari ini (23 Desember 2026)");

  const daylightSavingRange = getWhatsAppTransactionListRange(
    "today",
    "America/Los_Angeles",
    "2026-03-08",
  );
  assert.equal(
    daylightSavingRange.start.toISOString(),
    "2026-03-08T08:00:00.000Z",
  );
  assert.equal(
    daylightSavingRange.end.toISOString(),
    "2026-03-09T07:00:00.000Z",
  );
});

test("parses image attachment replacement captions with bounded attachment numbers", () => {
  assert.deepEqual(
    parseWhatsAppAttachmentReplacementCommand(
      "ganti lampiran deadbeef 2",
    ),
    { reference: "deadbeef", attachmentNumber: 2 },
  );
  assert.deepEqual(
    parseWhatsAppAttachmentReplacementCommand(
      "GANTI LAMPIRAN 01234567-89ab-cdef-0123-456789abcdef 1",
    ),
    {
      reference: "01234567-89ab-cdef-0123-456789abcdef",
      attachmentNumber: 1,
    },
  );
  assert.equal(
    parseWhatsAppAttachmentReplacementCommand(
      ".trx ganti lampiran deadbeef 4",
    ),
    null,
  );
  assert.equal(
    parseWhatsAppAttachmentReplacementCommand(".trx ganti lampiran deadbeef"),
    null,
  );
});

test("recognizes attachment requests before they reach the natural-language finance agent", () => {
  assert.equal(
    isWhatsAppAttachmentRequest(
      "tolong tambahkan foto ini untuk lampiran transaksi income senilai 60 ribu",
    ),
    true,
  );
  assert.equal(isWhatsAppAttachmentRequest("ganti foto transaksi bulan lalu"), true);
  assert.equal(
    isWhatsAppAttachmentRequest("tadi gw baru aja dapat uang cash senilai 60 ribu"),
    false,
  );
  assert.equal(
    isWhatsAppAttachmentRequest("tampilkan transaksi yang punya lampiran"),
    false,
  );
});

test("recognizes media transcription requests without treating ordinary finance reads as scans", () => {
  assert.equal(isWhatsAppMediaTranscriptionRequest("tolong transkripkan"), true);
  assert.equal(isWhatsAppMediaTranscriptionRequest("baca struk ini"), true);
  assert.equal(
    isWhatsAppMediaTranscriptionRequest("catat transaksi dari nota ini"),
    true,
  );
  assert.equal(
    isWhatsAppMediaTranscriptionRequest("tampilkan transaksi bulan ini"),
    false,
  );
});

test("keeps explicit photo attachment requests separate from media transcription", () => {
  assert.equal(
    isWhatsAppPhotoAttachmentRequest(
      "tambahkan ke transaksi pemasukan 60 ribu",
    ),
    true,
  );
  assert.equal(
    isWhatsAppPhotoAttachmentRequest(
      "tambahkan foto ini untuk lampiran transaksi income senilai 60 ribu",
    ),
    true,
  );
  assert.equal(
    isWhatsAppPhotoAttachmentRequest("tolong transkripsikan dan catat transaksi ini"),
    false,
  );
  assert.equal(isWhatsAppPhotoAttachmentRequest("pemasukan 60 ribu"), false);
});

test("extracts exact transaction criteria from natural-language photo replies", () => {
  assert.deepEqual(
    parseWhatsAppAttachmentIntent(
      "tolong tambahkan foto ini untuk lampiran transaksi income senilai 60 ribu",
      true,
    ),
    {
      operation: "add",
      reference: undefined,
      transactionType: "income",
      amount: "60000",
    },
  );
  assert.deepEqual(
    parseWhatsAppAttachmentIntent("income Rp60.000", true),
    {
      operation: "add",
      reference: undefined,
      transactionType: "income",
      amount: "60000",
    },
  );
  assert.equal(parseWhatsAppAttachmentIntent("income 60k", true)?.amount, "60000");
  assert.equal(
    parseWhatsAppAttachmentIntent(
      "transaksi tanggal 2025-12-22 pemasukan senilai 60 ribu",
      true,
    )?.amount,
    "60000",
  );
  assert.equal(parseWhatsAppAttachmentIntent("income 60 ribu"), null);
  assert.deepEqual(
    parseWhatsAppAttachmentIntent("ganti lampiran deadbeef 2"),
    {
      operation: "replace",
      reference: "deadbeef",
      attachmentNumber: 2,
    },
  );
  assert.deepEqual(
    parseWhatsAppAttachmentIntent("#01234567-89ab-cdef-0123-456789abcdef", true),
    {
      operation: "add",
      reference: "01234567-89ab-cdef-0123-456789abcdef",
      transactionType: undefined,
      amount: undefined,
    },
  );
});

test("validates WhatsApp image bytes against their declared image type", () => {
  assert.equal(
    hasValidImageSignature(
      new Uint8Array([0xff, 0xd8, 0xff, 0x00]),
      "image/jpeg",
    ),
    true,
  );
  assert.equal(
    hasValidImageSignature(
      new Uint8Array([
        0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a,
      ]),
      "image/png",
    ),
    true,
  );
  assert.equal(
    hasValidImageSignature(
      new TextEncoder().encode("RIFFxxxxWEBP"),
      "image/webp",
    ),
    true,
  );
  assert.equal(
    hasValidImageSignature(new TextEncoder().encode("not an image"), "image/png"),
    false,
  );
});

test("normalizes and validates WhatsApp audio formats and signatures", () => {
  assert.equal(
    normalizeWhatsAppMediaMimeType("audio/ogg; codecs=opus"),
    "audio/ogg",
  );
  assert.equal(
    isSupportedWhatsAppAudioMimeType("audio/ogg; codecs=opus"),
    true,
  );
  assert.equal(isSupportedWhatsAppAudioMimeType("audio/amr"), false);
  assert.equal(
    hasValidWhatsAppAudioSignature(
      new TextEncoder().encode("OggS\u0000\u0002"),
      "audio/ogg",
    ),
    true,
  );
  assert.equal(
    hasValidWhatsAppAudioSignature(
      new TextEncoder().encode("not audio"),
      "audio/ogg",
    ),
    false,
  );
});

test("accepts WhatsApp audio webhook payloads for voice notes", () => {
  const parsed = whatsappWebhookSchema.safeParse({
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
                  id: "wamid.audio",
                  from: "628123456789",
                  type: "audio",
                  audio: {
                    id: "media.audio",
                    mime_type: "audio/ogg; codecs=opus",
                    voice: true,
                  },
                },
              ],
            },
          },
        ],
      },
    ],
  });
  assert.equal(parsed.success, true);
});

test("accepts WhatsApp interactive list selections", () => {
  assert.equal(
    whatsappWebhookSchema.safeParse({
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
                    id: "wamid.list",
                    from: "628123456789",
                    type: "interactive",
                    interactive: {
                      type: "list_reply",
                      list_reply: {
                        id: "profile:accounts",
                        title: "Semua akun",
                        description: "Lihat daftar akun aktif",
                      },
                    },
                  },
                ],
              },
            },
          ],
        },
      ],
    }).success,
    true,
  );
});

test("parses all supported internal transaction proposals", () => {
  assert.deepEqual(
    parseWhatsAppActionCommand(
      "transfer 1250.2500 | Bank | Cash | tunai | 2026-12-22",
    ),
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
    parseWhatsAppActionCommand(
      "koreksi turun 0.5000 | Cash | selisih | 2026-12-22",
    ),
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
    parseWhatsAppActionCommand(
      "ubah deadbeef | keluar 25 | Food | Cash | makan | 2026-12-22",
    ).kind,
    "transaction-update",
  );
  assert.deepEqual(
    parseWhatsAppActionCommand("hapus deadbeef"),
    { kind: "transaction-delete", reference: "deadbeef" },
  );
});

test("parses internal budget and insight proposals", () => {
  assert.deepEqual(
    parseWhatsAppActionCommand(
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
  assert.deepEqual(parseWhatsAppActionCommand("budget"), { kind: "budget-list" });
  assert.deepEqual(parseWhatsAppActionCommand("budget hapus deadbeef"), {
    kind: "budget-delete",
    reference: "deadbeef",
  });
  assert.equal(
    parseWhatsAppActionCommand(
      "budget ubah deadbeef | Makan bulanan | Food | 600000 | IDR | 2026-12-01 | 2026-12-31",
    ).kind,
    "budget-update",
  );
  assert.deepEqual(parseWhatsAppActionCommand("insight 2026-12"), {
    kind: "insights",
    start: "2026-12-01",
  });
  assert.deepEqual(parseWhatsAppActionCommand("insight 2026-12-01|2026-12-31"), {
    kind: "insights",
    start: "2026-12-01",
    end: "2026-12-31",
  });
  assert.equal(
    parseWhatsAppActionCommand(
      "budget buat | Invalid | Food | 500000 | rupiah | 2026-12-01 | 2026-12-31",
    ).kind,
    "unknown",
  );
});

test("only .connect is parsed as an inbound command; all other text stays free text", () => {
  assert.deepEqual(
    parseWhatsAppInboundMessage(".connect 0123456789abcdef"),
    { kind: "connect", code: "0123456789ABCDEF" },
  );
  assert.deepEqual(
    parseWhatsAppInboundMessage(
      "tadi gw baru aja dapet uang cash senilai 60 ribu",
    ),
    {
      kind: "free-text",
      text: "tadi gw baru aja dapet uang cash senilai 60 ribu",
    },
  );
  assert.deepEqual(
    parseWhatsAppInboundMessage(".trx tadi dapat 60 ribu"),
    { kind: "free-text", text: ".trx tadi dapat 60 ribu" },
  );
  assert.deepEqual(
    parseWhatsAppInboundMessage(".connect nope"),
    { kind: "invalid-connect" },
  );
});

test("parses only valid WhatsApp confirmation button payloads", () => {
  assert.deepEqual(
    parseWhatsAppActionButtonId("confirm:0123456789abcdef"),
    { action: "confirm", code: "0123456789ABCDEF" },
  );
  assert.deepEqual(
    parseWhatsAppActionButtonId("reject:0123456789ABCDEF"),
    { action: "reject", code: "0123456789ABCDEF" },
  );
  assert.equal(parseWhatsAppActionButtonId("confirm:short"), null);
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
                  context: { id: "wamid.photo" },
                  text: { body: ".help" },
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
                    id: "wamid.image",
                    from: "628123456789",
                    type: "image",
                    image: {
                      id: "media-123",
                      mime_type: "image/jpeg",
                      caption: ".trx ganti lampiran deadbeef 1",
                    },
                  },
                ],
              },
            },
          ],
        },
      ],
    }).success,
    true,
  );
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
                    text: { body: ".help" },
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
                    id: "wamid.button",
                    from: "628123456789",
                    type: "interactive",
                    interactive: {
                      type: "button_reply",
                      button_reply: {
                        id: "confirm:0123456789ABCDEF",
                        title: "Konfirmasi",
                      },
                    },
                  },
                ],
              },
            },
          ],
        },
      ],
    }).success,
    true,
  );
});
