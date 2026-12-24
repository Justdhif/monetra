# WhatsApp Cloud API Setup

Monetra uses Meta's official WhatsApp Cloud API. The Vercel deployment receives signed webhooks at `/api/whatsapp/webhook`; it does not keep a WhatsApp Web session or a persistent socket open.

## Messages and supported actions

`.connect` is the only dot command. To link a WhatsApp sender, create a one-time code from the signed-in Monetra Profile page and send:

```text
.connect <one-time-code>
```

After linking, send requests in natural language. Examples:

```text
Berapa saldo akun saya?
Profile akun saya
tadi gw baru aja dapet uang cash senilai 60 ribu
Catat pengeluaran 25 ribu untuk makan siang dari cash
Transfer 100 ribu dari bank ke cash
Tampilkan transaksi bulan ini
Buat budget makan sebesar 500 ribu untuk Desember
Hapus budget makan
Bandingkan pemasukan dan pengeluaran bulan ini
```

The assistant supports account balances, transaction and budget reads and changes, and financial reports. Clear income/expense statements with an amount are prepared directly as transaction previews; the assistant should not ask whether the user intends to record a clearly stated event. Category and existing account names are matched against the linked user's active records.

Read requests keep the scope the user asked for. For example, `lihat semua transaksi hari ini` returns only transactions dated today in the user's profile time zone; `transaksi bulan ini` returns the current month; and `seluruh transaksi akun saya` requests the broader account list. The assistant should not append a second AI-generated list or broaden a date-specific request.

If a clearly named account does not exist, the preview identifies the proposed account and its defaults before anything is written: account type is inferred from the message (otherwise `other`), currency is inferred if specified (otherwise `IDR`), and opening balance is `0`. The account and transaction are created atomically only after the user chooses **Konfirmasi**.

Every transaction or budget mutation shows a preview with **Konfirmasi** and **Tolak** buttons and expires after 15 minutes. On confirmation, Monetra sends a processing status before applying the mutation, then replies with the result. Transactions default to the date in the user's Monetra time zone. Reports summarize income, expenses, cash flow, category leaders, recent weekly trends, and active budgets for the requested period. Linking codes expire after 10 minutes and are single-use. Unlink a sender from the Profile page.

To see your Monetra profile, send `profil akun saya` or `profile akun saya`. The bot sends your authentication profile avatar with your display name, default currency, time zone, and WhatsApp link status in the image caption, followed by a WhatsApp list menu for all transactions, budgets, or active accounts. Menu selections use the same user-scoped reads as natural-language requests. If the authentication profile has no avatar or WhatsApp cannot fetch it, the profile details are sent as text and the menu is still displayed.

Clear natural-language transfers such as `tolong transfer 110 ribu dari dana ke cash` are parsed directly into the normal confirmation preview, so they do not depend on the AI choosing the correct action. The amount and exact source/destination account names are retained; standard ownership, currency, and same-account checks still apply.

For balance read requests, Monetra uses its own formatted account summary instead of forwarding model-generated raw tool data. A request naming one account returns only that account and up to 10 transactions related to it; an overall balance request may include all active accounts and the latest transactions. Transaction-list responses display at most 10 entries and report the exact number of remaining matches. Text lists use `- ` prefixes, transfer directions use the ASCII `->` arrow, and financial data is not rendered as a Markdown table. The assistant also uses up to 10 recent text exchanges from the previous 24 hours to understand short follow-ups; expired context is purged during webhook cleanup or the next context read/save, and unlinking deletes the user's turns. Media files are not retained as conversation context.

To add a transaction image, send a JPEG, PNG, or WebP photo and reply to that photo with a description such as `tambahkan ke transaksi pemasukan 60 ribu`. Monetra temporarily keeps the WhatsApp media reference for 10 minutes, then matches the exact transaction type, amount, and currency against the linked user's transactions. If exactly one transaction matches, Monetra previews the addition; if several match, it asks for a transaction reference instead of guessing. After confirmation, Monetra saves the image privately and inserts its metadata atomically with the confirmation status; failed attempts clean up the uploaded object. Each transaction can have at most three attachments. Images are limited to 5 MB.

To replace an existing transaction image, send a photo with the caption `ganti lampiran <transaction-ref> <number>`, or reply to a photo with that text. The transaction list shows attachment references and attachment numbers in newest-first order. Monetra previews the replacement with confirmation buttons and retains the old image unless confirmation succeeds. Attachment requests are handled against the linked user's data directly rather than being sent to the natural-language finance assistant.

## Transcribe receipts and voice notes

Send a receipt or transaction screenshot with a natural-language caption such as `tolong transkripsikan dan catat transaksi ini`. You can also send the image without a caption, then reply to it with a request. For audio or a voice note, send the file first and reply to it with a request such as `transkripsikan dan catat transaksi ini`. Audio captions are also accepted when WhatsApp includes one.

Monetra sends a processing status, reads image text with Groq's vision model, or transcribes Indonesian audio with Groq Whisper, then passes the recognized text to the finance assistant. If the details are sufficient, the bot shows the normal transaction preview with **Konfirmasi** and **Tolak**; it does not save a transaction before confirmation. If the amount, transaction type, or account is unclear, the assistant asks a follow-up instead of guessing. A failed or unsupported file gets a retry message.

The temporary WhatsApp media reference expires after 10 minutes. Images are limited to 5 MB. Audio is limited to 25 MB and supports OGG, MP3, M4A, WAV, WebM, and FLAC; WhatsApp voice notes commonly use OGG/Opus. An image is treated as an existing-transaction attachment only when the request explicitly asks to add or replace an attachment, such as `tambahkan foto ini ke transaksi pemasukan 60 ribu`.

The feature uses the existing server-side `GROQ_API_KEY`; it does not require another credential. Audio transcription uses `whisper-large-v3-turbo` with Indonesian selected, while image reading uses `qwen/qwen3.8-27b`; `GROQ_MODEL` continues to configure the text finance assistant. Media bytes are downloaded from Meta and sent to Groq for processing, and Monetra stores only the short-lived Meta media reference unless the user separately confirms saving an image as a transaction attachment. Review Groq's current privacy and data-retention terms before enabling this with real financial records.

## Natural-language assistant

After a WhatsApp sender is linked, ordinary text messages except `.connect` and replies tied to a pending media draft are interpreted as natural-language requests by the Groq assistant. Photo attachment requests are matched deterministically against the linked user's transactions and do not rely on the assistant guessing a transaction. For example, `tadi baru dapat uang cash senilai 60 ribu` asks the assistant to prepare an income transaction preview.

Configure these server-only environment variables:

| Variable | Required | Kegunaan |
| --- | --- | --- |
| `GROQ_API_KEY` | Ya untuk AI mode | API key server-side dari Groq |
| `GROQ_MODEL` | Opsional | Default: `openai/gpt-oss-20b` |

The assistant accesses private data only through server-side tools scoped to the linked Monetra user. It can prepare transaction and budget changes, but every change requires the user to choose one of the preview buttons. The assistant cannot confirm or cancel changes on the user's behalf. If the requested target or required details are ambiguous, it asks a follow-up question.

Monetra stores up to 10 recent text exchanges for 24 hours so the assistant can interpret short follow-ups. Those exchanges are included in later prompts sent to Groq along with the current request; review Groq's current privacy and data-retention terms before enabling this integration with real financial data.

For linked text messages, Monetra also requests WhatsApp's native typing indicator before processing the reply. The indicator is dismissed when the reply is sent or after WhatsApp's 25-second limit. This request also marks the inbound message as read. If the indicator request fails, Monetra logs the status and continues processing the reply.

## Meta Developers setup

1. Create a Meta app with the business use case and add the WhatsApp product. Start with the test business phone number and add your WhatsApp account as a permitted test recipient.
2. In the WhatsApp API setup page, note the **Phone Number ID**. The temporary access token shown there is for testing. For a direct developer's production setup, Meta recommends a System User access token with the required business and WhatsApp permissions; see the production-number section below.
3. Find the app's **App Secret** in the Meta app settings. Do not use the app ID in its place.
4. Generate a random webhook verification token of at least 32 characters. This token is chosen by you; it is separate from the Meta access token and App Secret.
5. Add these variables to the Vercel project's server-side Environment Variables. Do not prefix them with `NEXT_PUBLIC_`.

| Variable | Meta source |
| --- | --- |
| `WHATSAPP_APP_SECRET` | Meta app settings |
| `WHATSAPP_ACCESS_TOKEN` | WhatsApp API setup or production System User |
| `WHATSAPP_PHONE_NUMBER_ID` | WhatsApp API setup |
| `WHATSAPP_VERIFY_TOKEN` | Random value generated for this webhook |
| `WHATSAPP_GRAPH_API_VERSION` | Optional; defaults to `v27.0` |

6. Deploy the app, then in Meta's WhatsApp configuration set the callback URL to `https://<your-domain>/api/whatsapp/webhook` and enter the exact `WHATSAPP_VERIFY_TOKEN` value. Subscribe the app to the `messages` webhook field.
7. Send `.connect <one-time-code>` from the WhatsApp number, then test a natural-language balance request, a transaction preview and its buttons, budget/report requests, and unlinking.

Meta's Graph API versions and dashboard labels change over time. Check the [Graph API changelog](https://developers.facebook.com/documentation/development/graph-api/changelog) before changing the configured version. For detailed Cloud API instructions, use Meta's [Get Started](https://developers.facebook.com/documentation/business-messaging/whatsapp/cloud-api/get-started) and [Text Messages](https://developers.facebook.com/documentation/business-messaging/whatsapp/messages/text-messages) guides.

## Use your own business phone number

The test number is separate from a real business number. To switch this Monetra deployment to your own number:

1. Use a number owned by you or your business that can receive Meta's SMS or voice verification. Prefer a dedicated business SIM/eSIM, and add it to the WhatsApp account in WhatsApp Manager or the Meta App Dashboard. Verify ownership and set the required display name.
2. Check whether the number is already registered in the consumer WhatsApp app or WhatsApp Business app before proceeding. Under Meta's standard Cloud API registration, a number already in use with WhatsApp must first be deleted from that WhatsApp account; once registered for Cloud API, it cannot continue to be used in the WhatsApp app. Do not do this to a personal number unless you accept that impact.
3. If you need to keep using an existing WhatsApp Business app number, Meta offers a separate Coexistence onboarding path through Embedded Signup for eligible businesses. It requires a Tech Provider or Solution Partner setup and is **not implemented in Monetra's current manual Cloud API integration**. A dedicated number is the simpler option for this project.
4. Add and verify the number in Meta. Adding it in WhatsApp Manager does not by itself complete Cloud API registration: Meta requires a `POST` request to `/{PHONE_NUMBER_ID}/register`. Use the current Graph API version and an access token with the required permissions. The JSON body is:

   ```json
   {
     "messaging_product": "whatsapp",
     "pin": "<six-digit two-step verification PIN>"
   }
   ```

   The `pin` is the number's two-step verification PIN, not the SMS/voice ownership code. If you have not set a PIN, the registration request sets it. Use a secure API client and never put the access token in chat or a committed script.
5. For a direct-developer production token, create a System User in Business Settings, grant it access to the app and the WhatsApp/Messaging assets, then generate a token for the app with `business_management`, `whatsapp_business_management`, and `whatsapp_business_messaging`. Apply your business's token-expiration and rotation policy.
6. In Vercel, replace `WHATSAPP_PHONE_NUMBER_ID` with the new number's **Phone Number ID** and `WHATSAPP_ACCESS_TOKEN` with the production token. The Phone Number ID is not the visible phone number. Keep the App Secret and verification token unchanged unless you intentionally rotate them. Redeploy after changing environment variables.
7. Confirm the new business number is connected in WhatsApp Manager and that the app is subscribed to the `messages` webhook field for its WhatsApp account. Then test the number and webhook before using it with real transactions.

See Meta's [business phone number requirements](https://developers.facebook.com/documentation/business-messaging/whatsapp/business-phone-numbers/phone-numbers), [phone number registration](https://developers.facebook.com/documentation/business-messaging/whatsapp/business-phone-numbers/registration), [access token guide](https://developers.facebook.com/documentation/business-messaging/whatsapp/access-tokens), and [Business App Coexistence requirements](https://developers.facebook.com/documentation/business-messaging/whatsapp/embedded-signup/onboarding-business-app-users) for the current Meta-side workflow.

## Database and local development

Generate and review the schema migration before applying it:

```powershell
npm run db:generate
npm run db:migrate
```

Apply migrations through the project's normal release process; do not run production migrations as part of the Vercel build.

Meta must be able to reach the webhook over public HTTPS. For local testing, expose the local Next.js server through a temporary HTTPS tunnel and configure that URL as the callback. Keep the tunnel private and remove it when testing is complete.

Never commit Meta credentials, add them to client-side environment variables, or paste them into chat. Configure them directly in Vercel and local secret stores.

## Operational notes

- Webhook signatures are verified before parsing or processing the payload.
- Duplicate pending actions are keyed by Meta's message ID and retained as idempotency records after expiry. Confirmation, optional account creation, and transaction creation happen atomically to avoid duplicate financial records on webhook retries.
- Webhook work, including media transcription, is synchronous and intended for low-volume MVP use. Verify the Vercel function duration against Groq and Meta webhook time limits. Add a durable queue before using it for high-volume or latency-sensitive traffic.
- Replies are sent through the Cloud API. Production use remains subject to Meta's business policies, access-token setup, and messaging rules.
