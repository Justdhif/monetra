CREATE TABLE "whatsapp_connections" (
	"user_id" text PRIMARY KEY NOT NULL,
	"wa_id" text NOT NULL,
	"linked_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "whatsapp_connections_wa_id_unique" UNIQUE("wa_id")
);
--> statement-breakpoint
CREATE TABLE "whatsapp_link_codes" (
	"token_hash" text PRIMARY KEY NOT NULL,
	"user_id" text NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "whatsapp_pending_transactions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" text NOT NULL,
	"sender_id" text NOT NULL,
	"source_message_id" text NOT NULL,
	"confirmation_message_id" text,
	"confirmation_code_hash" text NOT NULL,
	"type" text NOT NULL,
	"amount" numeric(19, 4) NOT NULL,
	"account_id" uuid NOT NULL,
	"account_currency" varchar(3) NOT NULL,
	"category_id" uuid NOT NULL,
	"description" text,
	"occurred_at" timestamp with time zone NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	"status" text DEFAULT 'pending' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "whatsapp_pending_source_message_unique" UNIQUE("source_message_id"),
	CONSTRAINT "whatsapp_pending_confirmation_message_unique" UNIQUE("confirmation_message_id"),
	CONSTRAINT "whatsapp_pending_confirmation_code_unique" UNIQUE("confirmation_code_hash"),
	CONSTRAINT "whatsapp_pending_type_check" CHECK ("whatsapp_pending_transactions"."type" IN ('income', 'expense')),
	CONSTRAINT "whatsapp_pending_amount_check" CHECK ("whatsapp_pending_transactions"."amount" > 0 AND "whatsapp_pending_transactions"."amount" <= 999999999999999.9999),
	CONSTRAINT "whatsapp_pending_status_check" CHECK ("whatsapp_pending_transactions"."status" IN ('pending', 'confirmed', 'cancelled', 'expired')),
	CONSTRAINT "whatsapp_pending_description_check" CHECK ("whatsapp_pending_transactions"."description" IS NULL OR length("whatsapp_pending_transactions"."description") <= 200)
);
--> statement-breakpoint
ALTER TABLE "whatsapp_pending_transactions" ADD CONSTRAINT "whatsapp_pending_account_fk" FOREIGN KEY ("user_id","account_id") REFERENCES "public"."financial_accounts"("user_id","id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "whatsapp_pending_transactions" ADD CONSTRAINT "whatsapp_pending_category_fk" FOREIGN KEY ("user_id","category_id") REFERENCES "public"."categories"("user_id","id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "whatsapp_link_codes_user_id_idx" ON "whatsapp_link_codes" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "whatsapp_pending_sender_status_idx" ON "whatsapp_pending_transactions" USING btree ("sender_id","status","expires_at");--> statement-breakpoint
CREATE INDEX "whatsapp_pending_user_created_idx" ON "whatsapp_pending_transactions" USING btree ("user_id","created_at");