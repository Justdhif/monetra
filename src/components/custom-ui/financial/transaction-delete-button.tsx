"use client";

import type { FormEvent } from "react";
import { cn } from "cn";
import { deleteTransactionAction } from "@/app/(app)/actions";
import { FinanceActionForm } from "@/components/custom-ui/feedback/finance-action-form";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export function TransactionDeleteButton({
  transactionId,
  label,
  buttonClassName,
}: {
  transactionId: string;
  label: string;
  buttonClassName?: string;
}) {
  function confirmDelete(event: FormEvent<HTMLFormElement>) {
    if (
      !window.confirm(
        `Delete "${label}"? This will remove its effect from balances and reports.`,
      )
    ) {
      event.preventDefault();
    }
  }

  return (
    <FinanceActionForm
      action={deleteTransactionAction}
      className="w-full"
      onSubmit={confirmDelete}
    >
      <Input name="transactionId" type="hidden" value={transactionId} />
      <Button
        className={cn("h-auto min-h-11 w-full", buttonClassName)}
        type="submit"
        variant="destructive"
      >
        Delete transaction
      </Button>
    </FinanceActionForm>
  );
}
