CREATE TABLE "whatsapp_conversation_turns" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" text NOT NULL,
	"source_message_id" text NOT NULL,
	"user_message" text NOT NULL,
	"assistant_message" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "whatsapp_conversation_source_message_unique" UNIQUE("source_message_id")
);
--> statement-breakpoint
ALTER TABLE "whatsapp_conversation_turns" ADD CONSTRAINT "whatsapp_conversation_turns_user_id_whatsapp_connections_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."whatsapp_connections"("user_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "whatsapp_conversation_user_created_at_idx" ON "whatsapp_conversation_turns" USING btree ("user_id","created_at");