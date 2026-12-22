CREATE TABLE "whatsapp_pending_actions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" text NOT NULL,
	"sender_id" text NOT NULL,
	"source_message_id" text NOT NULL,
	"confirmation_message_id" text,
	"confirmation_code_hash" text NOT NULL,
	"action_type" text NOT NULL,
	"payload" jsonb NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	"status" text DEFAULT 'pending' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "whatsapp_pending_actions_source_message_unique" UNIQUE("source_message_id"),
	CONSTRAINT "whatsapp_pending_actions_confirmation_message_unique" UNIQUE("confirmation_message_id"),
	CONSTRAINT "whatsapp_pending_actions_confirmation_code_unique" UNIQUE("confirmation_code_hash"),
	CONSTRAINT "whatsapp_pending_actions_type_check" CHECK ("whatsapp_pending_actions"."action_type" IN (
        'transaction-create',
        'transaction-update',
        'transaction-delete',
        'budget-create',
        'budget-update',
        'budget-delete'
      )),
	CONSTRAINT "whatsapp_pending_actions_status_check" CHECK ("whatsapp_pending_actions"."status" IN ('pending', 'confirmed', 'cancelled', 'expired'))
);
--> statement-breakpoint
CREATE INDEX "whatsapp_pending_actions_sender_status_idx" ON "whatsapp_pending_actions" USING btree ("sender_id","status","expires_at");--> statement-breakpoint
CREATE INDEX "whatsapp_pending_actions_user_created_idx" ON "whatsapp_pending_actions" USING btree ("user_id","created_at");