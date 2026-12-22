"use client";

import { useActionState, useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import {
  createCategoryAction,
  type FinanceActionState,
  updateCategoryAction,
} from "@/app/(app)/actions";
import { CustomSelect } from "@/components/custom-ui/financial/custom-select";
import { useFinanceActionToast } from "@/components/custom-ui/feedback/use-finance-action-toast";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

const initialState: FinanceActionState = { message: "", success: false };

export function CategoryForm({
  category,
}: {
  category?: { id: string; name: string; type: string };
}) {
  const [state, formAction, pending] = useActionState(
    category ? updateCategoryAction : createCategoryAction,
    initialState,
  );
  const formRef = useRef<HTMLFormElement>(null);
  const router = useRouter();
  useFinanceActionToast(state);

  useEffect(() => {
    if (!state.success) return;
    formRef.current?.reset();
    router.refresh();
  }, [router, state.success]);

  return (
    <form action={formAction} className="flex flex-col gap-3 sm:flex-row" ref={formRef}>
      <Label className="flex-1 flex-col items-stretch text-sm font-medium">
        Category name
        <Input
          autoComplete="off"
          className="min-h-11 w-full rounded-xl border border-input bg-background px-3 font-normal outline-none focus-visible:ring-2 focus-visible:ring-ring"
          maxLength={60}
          name="name"
          defaultValue={category?.name}
          placeholder="e.g. Pet care"
          required
        />
      </Label>
      <div className="space-y-2 text-sm font-medium sm:w-40">
        <Label htmlFor="category-type-select">Type</Label>
        <CustomSelect
          defaultValue={category?.type ?? "expense"}
          id="category-type-select"
          name="type"
          options={[
            { value: "expense", label: "Expense" },
            { value: "income", label: "Income" },
          ]}
        />
      </div>
      {category ? (
        <Input name="categoryId" type="hidden" value={category.id} />
      ) : null}
      <div className="self-end">
        <Button className="min-h-11" disabled={pending} type="submit">
          {pending
            ? category
              ? "Saving..."
              : "Adding..."
            : category
              ? "Save category"
              : "Add category"}
        </Button>
      </div>
      {state.message && !state.success ? (
        <p
          className="basis-full text-sm text-destructive"
          role="alert"
        >
          {state.message}
        </p>
      ) : null}
    </form>
  );
}
