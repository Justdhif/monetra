CREATE TABLE "whatsapp_attachment_drafts" (
	"source_message_id" text PRIMARY KEY NOT NULL,
	"user_id" text NOT NULL,
	"sender_id" text NOT NULL,
	"media_id" text NOT NULL,
	"mime_type" varchar(100) NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "whatsapp_attachment_drafts_mime_check" CHECK ("whatsapp_attachment_drafts"."mime_type" IN ('image/jpeg', 'image/png', 'image/webp'))
);
--> statement-breakpoint
CREATE INDEX "whatsapp_attachment_drafts_sender_expiry_idx" ON "whatsapp_attachment_drafts" USING btree ("sender_id","expires_at");--> statement-breakpoint
CREATE INDEX "whatsapp_attachment_drafts_expiry_idx" ON "whatsapp_attachment_drafts" USING btree ("expires_at");