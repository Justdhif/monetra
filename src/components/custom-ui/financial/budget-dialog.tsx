"use client";

import { Pencil, Plus } from "lucide-react";
import {
  type ComponentProps,
  type ReactNode,
  useCallback,
  useState,
} from "react";
import { BudgetForm } from "@/components/custom-ui/financial/budget-form";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";

type FormProps = ComponentProps<typeof BudgetForm>;

export function BudgetDialog({
  categories,
  currency,
  periodStart,
  periodEnd,
  budget,
  triggerLabel,
  triggerContent,
  triggerVariant = "default",
  triggerClassName,
  showPlusIcon = !budget,
  onSuccess,
}: {
  categories: FormProps["categories"];
  currency: string;
  periodStart: string;
  periodEnd: string;
  budget?: FormProps["budget"];
  triggerLabel?: string;
  triggerContent?: ReactNode;
  triggerVariant?: "default" | "outline" | "ghost";
  triggerClassName?: string;
  showPlusIcon?: boolean;
  onSuccess?: () => void;
}) {
  const [open, setOpen] = useState(false);
  const handleSuccess = useCallback(() => {
    setOpen(false);
    onSuccess?.();
  }, [onSuccess]);

  return (
    <Dialog onOpenChange={setOpen} open={open}>
      <DialogTrigger
        render={
          <Button
            className={triggerClassName}
            type="button"
            variant={triggerVariant}
          />
        }
      >
        {triggerContent ?? (
          <>
            {showPlusIcon ? (
              <Plus aria-hidden="true" className="size-4" />
            ) : budget ? (
              <Pencil aria-hidden="true" className="size-4" />
            ) : null}
            {triggerLabel ?? (budget ? "Edit budget" : "Create budget")}
          </>
        )}
      </DialogTrigger>
      <DialogContent className="max-h-[90dvh] overflow-y-auto rounded-2xl border border-border bg-surface p-6 sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>{budget ? "Edit budget" : "Create a budget"}</DialogTitle>
          <DialogDescription>
            Set a category or reusable transaction budget and its period.
          </DialogDescription>
        </DialogHeader>
        <BudgetForm
          budget={budget}
          categories={categories}
          currency={currency}
          onSuccess={handleSuccess}
          periodEnd={periodEnd}
          periodStart={periodStart}
        />
      </DialogContent>
    </Dialog>
  );
}
