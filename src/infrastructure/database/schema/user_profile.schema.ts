import { sql } from "drizzle-orm";
import { check, pgTable, text, timestamp, varchar } from "drizzle-orm/pg-core";

export const userProfiles = pgTable(
  "user_profiles",
  {
    userId: text("user_id").primaryKey(),
    displayName: text("display_name"),
    avatarKey: text("avatar_key"),
    defaultCurrency: varchar("default_currency", { length: 3 })
      .notNull()
      .default("IDR"),
    timezone: text("timezone").notNull().default("Asia/Jakarta"),
    theme: text("theme").notNull().default("system"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow()
      .$onUpdate(() => /* @__PURE__ */ new Date()),
  },
  (table) => [
    check(
      "user_profiles_theme_check",
      sql`${table.theme} IN ('light', 'dark', 'system')`,
    ),
  ],
);
