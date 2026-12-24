import { z } from "zod";

const moneyPattern = /^-?\d{1,15}(?:\.\d{1,4})?$/;
const positiveMoneyPattern = /^(?=.*[1-9])\d{1,15}(?:\.\d{1,4})?$/;
const datePattern = /^\d{4}-\d{2}-\d{2}$/;

export const accountSchema = z.object({
  name: z.string().trim().min(1).max(80),
  type: z.enum(["cash", "bank", "ewallet", "savings", "other"]),
  initialBalance: z.string().regex(moneyPattern),
  currency: z.string().trim().regex(/^[A-Za-z]{3}$/).toUpperCase(),
});

export const transactionSchema = z
  .object({
    type: z.enum(["income", "expense", "transfer", "adjustment"]),
    amount: z.string().regex(positiveMoneyPattern),
    accountId: z.uuid(),
    destinationAccountId: z.union([z.uuid(), z.literal("")]).optional(),
    categoryId: z.union([z.uuid(), z.literal("")]).optional(),
    budgetId: z.union([z.uuid(), z.literal("")]).optional(),
    adjustmentDirection: z
      .enum(["increase", "decrease"])
      .or(z.literal(""))
      .optional(),
    description: z.string().trim().max(200).optional(),
    occurredAt: z.string().regex(datePattern),
  })
  .refine(
    (input) => {
      const date = new Date(`${input.occurredAt}T00:00:00.000Z`);
      return (
        Number.isFinite(date.getTime()) &&
        date.toISOString().slice(0, 10) === input.occurredAt
      );
    },
    { path: ["occurredAt"], message: "Enter a valid transaction date." },
  )
  .superRefine((input, context) => {
    if (input.type === "transfer") {
      if (!input.destinationAccountId) {
        context.addIssue({
          code: "custom",
          path: ["destinationAccountId"],
          message: "Choose a destination account.",
        });
      }
      if (input.destinationAccountId === input.accountId) {
        context.addIssue({
          code: "custom",
          path: ["destinationAccountId"],
          message: "Source and destination accounts must be different.",
        });
      }
      if (
        (input.categoryId && input.categoryId !== "") ||
        input.adjustmentDirection
      ) {
        context.addIssue({
          code: "custom",
          message: "Transfers cannot have a category or adjustment direction.",
        });
      }
    } else if (input.destinationAccountId) {
      context.addIssue({
        code: "custom",
        path: ["destinationAccountId"],
        message: "Only transfers can have a destination account.",
      });
    }

    if (
      input.type !== "expense" &&
      input.budgetId &&
      input.budgetId !== ""
    ) {
      context.addIssue({
        code: "custom",
        path: ["budgetId"],
        message: "Only expense transactions can use a budget.",
      });
    }

    if (input.type === "income" || input.type === "expense") {
      if (!input.categoryId || input.categoryId === "") {
        context.addIssue({
          code: "custom",
          path: ["categoryId"],
          message: "Choose a category for this transaction.",
        });
      }
      if (input.adjustmentDirection) {
        context.addIssue({
          code: "custom",
          path: ["adjustmentDirection"],
          message: "Only adjustments can have a direction.",
        });
      }
    }

    if (input.type === "adjustment") {
      if (input.categoryId && input.categoryId !== "") {
        context.addIssue({
          code: "custom",
          path: ["categoryId"],
          message: "Adjustments cannot have a category.",
        });
      }
      if (!input.adjustmentDirection) {
        context.addIssue({
          code: "custom",
          path: ["adjustmentDirection"],
          message: "Choose an adjustment direction.",
        });
      }
    }
  });

export const categorySchema = z.object({
  name: z.string().trim().min(1).max(60),
  type: z.enum(["income", "expense"]),
});

export const budgetSchema = z
  .object({
    budgetType: z.enum(["category", "transaction"]).default("category"),
    categoryId: z.union([z.uuid(), z.literal("")]).optional(),
    name: z.string().trim().min(1).max(80),
    amount: z.string().regex(positiveMoneyPattern),
    currency: z.string().trim().regex(/^[A-Za-z]{3}$/).toUpperCase(),
    periodStart: z.string().regex(datePattern),
    periodEnd: z.string().regex(datePattern),
  })
  .superRefine((input, context) => {
    if (
      input.budgetType === "category" &&
      (!input.categoryId || input.categoryId === "")
    ) {
      context.addIssue({
        code: "custom",
        path: ["categoryId"],
        message: "Choose an expense category.",
      });
    }
    if (
      input.budgetType === "transaction" &&
      input.categoryId &&
      input.categoryId !== ""
    ) {
      context.addIssue({
        code: "custom",
        path: ["categoryId"],
        message: "Transaction budgets cannot be linked to a category.",
      });
    }
  })
  .refine(
    ({ periodStart, periodEnd }) => {
      const start = new Date(`${periodStart}T00:00:00.000Z`);
      const end = new Date(`${periodEnd}T00:00:00.000Z`);
      if (
        !Number.isFinite(start.getTime()) ||
        !Number.isFinite(end.getTime()) ||
        start.toISOString().slice(0, 10) !== periodStart ||
        end.toISOString().slice(0, 10) !== periodEnd ||
        periodStart > periodEnd
      ) {
        return false;
      }

      return true;
    },
    {
      path: ["periodEnd"],
      message: "The period end must be on or after the start date.",
    },
  )
  .refine(
    ({ periodStart, periodEnd }) => {
      const start = new Date(`${periodStart}T00:00:00.000Z`);
      const end = new Date(`${periodEnd}T00:00:00.000Z`);
      const now = new Date();
      const maxHorizon = new Date(
        Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 4, 0),
      );
      const maxSpanEnd = new Date(
        Date.UTC(
          start.getUTCFullYear(),
          start.getUTCMonth() + 3,
          start.getUTCDate(),
        ),
      );

      return end <= maxHorizon && end <= maxSpanEnd;
    },
    {
      path: ["periodEnd"],
      message: "Budget period cannot exceed 3 months ahead.",
    },
  );

export const preferencesSchema = z.object({
  displayName: z.string().trim().max(80),
  defaultCurrency: z.string().trim().length(3).toUpperCase(),
  timezone: z.string().trim().min(1).max(64),
  theme: z.enum(["light", "dark", "system"]),
});
