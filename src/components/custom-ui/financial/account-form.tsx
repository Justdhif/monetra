"use client";

import { useActionState, useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import {
  createAccountAction,
  type FinanceActionState,
  updateAccountAction,
} from "@/app/(app)/actions";
import { CustomSelect } from "@/components/custom-ui/financial/custom-select";
import { useFinanceActionToast } from "@/components/custom-ui/feedback/use-finance-action-toast";
import { MoneyInput } from "@/components/custom-ui/financial/money-input";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

const initialState: FinanceActionState = { message: "", success: false };

export function AccountForm({
  account,
  defaultCurrency = "IDR",
  fixedFooter = false,
  onSuccess,
}: {
  account?: {
    id: string;
    name: string;
    type: string;
    initialBalance: string;
    currency: string;
  };
  defaultCurrency?: string;
  fixedFooter?: boolean;
  onSuccess?: () => void;
}) {
  const action = account ? updateAccountAction : createAccountAction;
  const [state, formAction, pending] = useActionState(action, initialState);
  const formRef = useRef<HTMLFormElement>(null);
  const router = useRouter();
  useFinanceActionToast(state);

  useEffect(() => {
    if (!state.success) return;
    if (!account) formRef.current?.reset();
    router.refresh();
    onSuccess?.();
  }, [account, onSuccess, router, state.success]);

  return (
    <form
      action={formAction}
      className={
        fixedFooter
          ? "flex min-h-0 flex-1 flex-col"
          : "grid gap-4 sm:grid-cols-2"
      }
      ref={formRef}
    >
      <div
        className={
          fixedFooter
            ? "grid min-h-0 flex-1 content-start gap-4 overflow-y-auto px-5 py-5 sm:grid-cols-2"
            : "contents"
        }
      >
        <Label className="flex-col items-stretch text-sm font-medium">
          Account name
          <Input
            autoComplete="off"
            className="min-h-11 w-full rounded-xl border border-input bg-background px-3 font-normal outline-none transition focus-visible:ring-2 focus-visible:ring-ring"
            maxLength={80}
            name="name"
            defaultValue={account?.name}
            placeholder="Everyday account"
            required
          />
        </Label>

        <div className="space-y-2 text-sm font-medium">
          <Label htmlFor="account-type-select">Account type</Label>
          <CustomSelect
            defaultValue={account?.type ?? "bank"}
            id="account-type-select"
            name="type"
            options={[
              { value: "cash", label: "Cash" },
              { value: "bank", label: "Bank account" },
              { value: "ewallet", label: "E-wallet" },
              { value: "savings", label: "Savings" },
              { value: "other", label: "Other" },
            ]}
          />
        </div>

        <Label className="flex-col items-stretch text-sm font-medium">
          Initial balance
          <MoneyInput
            className="min-h-11 w-full rounded-xl border border-input bg-background px-3 font-normal tabular-nums outline-none focus-visible:ring-2 focus-visible:ring-ring"
            defaultValue={account?.initialBalance ?? "0"}
            allowNegative
            id="account-initial-balance"
            name="initialBalance"
            required
          />
        </Label>

        <Label className="flex-col items-stretch text-sm font-medium">
          Currency
          <Input
            autoComplete="off"
            className="min-h-11 w-full rounded-xl border border-input bg-background px-3 font-normal uppercase outline-none focus-visible:ring-2 focus-visible:ring-ring"
            defaultValue={account?.currency ?? defaultCurrency}
            maxLength={3}
            name="currency"
            required
          />
        </Label>

        {account ? (
          <Input name="accountId" type="hidden" value={account.id} />
        ) : null}
      </div>
      <div
        className={
          fixedFooter
            ? "shrink-0 border-t border-border bg-surface px-5 py-4"
            : "space-y-2 sm:col-span-2"
        }
      >
        {state.message && !state.success ? (
          <p
            className="text-sm text-destructive"
            role="alert"
          >
            {state.message}
          </p>
        ) : null}
        <Button
          className={fixedFooter ? "min-h-11 w-full" : "min-h-11 w-full sm:w-auto"}
          disabled={pending}
          type="submit"
        >
          {pending
            ? account
              ? "Saving changes..."
              : "Saving account..."
            : account
              ? "Save changes"
              : "Add account"}
        </Button>
      </div>
    </form>
  );
}
