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
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";

type FormProps = ComponentProps<typeof BudgetForm>;

export function BudgetSheet({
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
  const handleOpenChange = useCallback(
    (nextOpen: boolean) => {
      setOpen(nextOpen);
    },
    [],
  );
  const handleSuccess = useCallback(() => {
    handleOpenChange(false);
    onSuccess?.();
  }, [handleOpenChange, onSuccess]);

  return (
    <Sheet onOpenChange={handleOpenChange} open={open}>
      <SheetTrigger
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
      </SheetTrigger>
      <SheetContent className="gap-0 bg-surface p-0" side="bottom">
        <SheetHeader className="shrink-0 border-b border-border px-5 pb-3 pt-1">
          <SheetTitle>{budget ? "Edit budget" : "Create a budget"}</SheetTitle>
          <SheetDescription>
            Set a category or reusable transaction budget and its period.
          </SheetDescription>
        </SheetHeader>
        <BudgetForm
          budget={budget}
          categories={categories}
          currency={currency}
          fixedFooter
          onSuccess={handleSuccess}
          periodEnd={periodEnd}
          periodStart={periodStart}
        />
      </SheetContent>
    </Sheet>
  );
}
