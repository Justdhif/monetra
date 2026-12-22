CREATE TABLE "categories" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" text NOT NULL,
	"name" text NOT NULL,
	"type" text NOT NULL,
	"icon" text,
	"color" text,
	"is_system" boolean DEFAULT false NOT NULL,
	"is_archived" boolean DEFAULT false NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "categories_user_id_id_unique" UNIQUE("user_id","id"),
	CONSTRAINT "categories_user_type_name_unique" UNIQUE("user_id","type","name"),
	CONSTRAINT "categories_type_check" CHECK ("categories"."type" IN ('income', 'expense'))
);
--> statement-breakpoint
CREATE TABLE "financial_accounts" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" text NOT NULL,
	"name" text NOT NULL,
	"type" text NOT NULL,
	"initial_balance" numeric(19, 4) DEFAULT '0' NOT NULL,
	"currency" varchar(3) DEFAULT 'IDR' NOT NULL,
	"icon" text,
	"color" text,
	"is_archived" boolean DEFAULT false NOT NULL,
	"archived_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "financial_accounts_user_id_id_unique" UNIQUE("user_id","id"),
	CONSTRAINT "financial_accounts_type_check" CHECK ("financial_accounts"."type" IN ('cash', 'bank', 'ewallet', 'savings', 'other')),
	CONSTRAINT "financial_accounts_balance_check" CHECK ("financial_accounts"."initial_balance" BETWEEN -999999999999999.9999 AND 999999999999999.9999),
	CONSTRAINT "financial_accounts_archive_check" CHECK (("financial_accounts"."is_archived" = FALSE AND "financial_accounts"."archived_at" IS NULL)
        OR ("financial_accounts"."is_archived" = TRUE AND "financial_accounts"."archived_at" IS NOT NULL))
);
--> statement-breakpoint
CREATE TABLE "transactions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" text NOT NULL,
	"account_id" uuid NOT NULL,
	"destination_account_id" uuid,
	"category_id" uuid,
	"type" text NOT NULL,
	"amount" numeric(19, 4) NOT NULL,
	"adjustment_direction" text,
	"description" text,
	"occurred_at" timestamp with time zone NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "transactions_user_id_id_unique" UNIQUE("user_id","id"),
	CONSTRAINT "transactions_type_check" CHECK ("transactions"."type" IN ('income', 'expense', 'transfer', 'adjustment')),
	CONSTRAINT "transactions_amount_check" CHECK ("transactions"."amount" > 0 AND "transactions"."amount" <= 999999999999999.9999),
	CONSTRAINT "transactions_transfer_check" CHECK ((
        "transactions"."type" = 'transfer'
        AND "transactions"."destination_account_id" IS NOT NULL
        AND "transactions"."destination_account_id" <> "transactions"."account_id"
        AND "transactions"."category_id" IS NULL
        AND "transactions"."adjustment_direction" IS NULL
      ) OR (
        "transactions"."type" <> 'transfer'
        AND "transactions"."destination_account_id" IS NULL
      )),
	CONSTRAINT "transactions_adjustment_check" CHECK ((
        "transactions"."type" = 'adjustment'
        AND "transactions"."adjustment_direction" IN ('increase', 'decrease')
        AND "transactions"."category_id" IS NULL
      ) OR (
        "transactions"."type" <> 'adjustment'
        AND "transactions"."adjustment_direction" IS NULL
      ))
);
--> statement-breakpoint
ALTER TABLE "transactions" ADD CONSTRAINT "transactions_source_account_fk" FOREIGN KEY ("user_id","account_id") REFERENCES "public"."financial_accounts"("user_id","id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "transactions" ADD CONSTRAINT "transactions_destination_account_fk" FOREIGN KEY ("user_id","destination_account_id") REFERENCES "public"."financial_accounts"("user_id","id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "transactions" ADD CONSTRAINT "transactions_category_fk" FOREIGN KEY ("user_id","category_id") REFERENCES "public"."categories"("user_id","id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "categories_user_type_archive_idx" ON "categories" USING btree ("user_id","type","is_archived");--> statement-breakpoint
CREATE INDEX "financial_accounts_user_archive_idx" ON "financial_accounts" USING btree ("user_id","is_archived");--> statement-breakpoint
CREATE INDEX "transactions_user_occurred_at_idx" ON "transactions" USING btree ("user_id","occurred_at");--> statement-breakpoint
CREATE INDEX "transactions_user_account_occurred_at_idx" ON "transactions" USING btree ("user_id","account_id","occurred_at");--> statement-breakpoint
CREATE INDEX "transactions_user_destination_occurred_at_idx" ON "transactions" USING btree ("user_id","destination_account_id","occurred_at");--> statement-breakpoint
CREATE INDEX "transactions_user_category_occurred_at_idx" ON "transactions" USING btree ("user_id","category_id","occurred_at");