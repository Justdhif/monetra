CREATE TABLE "transaction_attachments" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" text NOT NULL,
	"transaction_id" uuid NOT NULL,
	"storage_key" text NOT NULL,
	"file_name" text NOT NULL,
	"mime_type" text NOT NULL,
	"file_size" integer NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "transaction_attachments_storage_key_unique" UNIQUE("storage_key"),
	CONSTRAINT "transaction_attachments_size_check" CHECK ("transaction_attachments"."file_size" > 0 AND "transaction_attachments"."file_size" <= 5242880),
	CONSTRAINT "transaction_attachments_mime_check" CHECK ("transaction_attachments"."mime_type" IN ('image/jpeg', 'image/png', 'image/webp', 'application/pdf'))
);
--> statement-breakpoint
ALTER TABLE "transaction_attachments" ADD CONSTRAINT "transaction_attachments_transaction_fk" FOREIGN KEY ("user_id","transaction_id") REFERENCES "public"."transactions"("user_id","id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "transaction_attachments_user_tx_idx" ON "transaction_attachments" USING btree ("user_id","transaction_id");