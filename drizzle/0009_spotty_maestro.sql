ALTER TABLE "budgets" ALTER COLUMN "category_id" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "budgets" ADD COLUMN "budget_type" text DEFAULT 'category' NOT NULL;--> statement-breakpoint
ALTER TABLE "transactions" ADD COLUMN "budget_id" uuid;--> statement-breakpoint
ALTER TABLE "budgets" ADD CONSTRAINT "budgets_user_id_id_unique" UNIQUE("user_id","id");--> statement-breakpoint
ALTER TABLE "transactions" ADD CONSTRAINT "transactions_user_budget_fk" FOREIGN KEY ("user_id","budget_id") REFERENCES "public"."budgets"("user_id","id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "transactions_user_budget_occurred_at_idx" ON "transactions" USING btree ("user_id","budget_id","occurred_at");--> statement-breakpoint
ALTER TABLE "budgets" ADD CONSTRAINT "budgets_type_category_check" CHECK ((
        "budgets"."budget_type" = 'category'
        AND "budgets"."category_id" IS NOT NULL
      ) OR (
        "budgets"."budget_type" = 'transaction'
        AND "budgets"."category_id" IS NULL
      ));--> statement-breakpoint
ALTER TABLE "transactions" ADD CONSTRAINT "transactions_budget_type_check" CHECK ("transactions"."budget_id" IS NULL OR "transactions"."type" = 'expense');