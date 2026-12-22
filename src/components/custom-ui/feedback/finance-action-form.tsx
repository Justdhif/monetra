"use client";

import type { ComponentProps } from "react";
import { useActionState } from "react";
import { toast } from "sonner";
import type { FinanceActionState } from "@/app/(app)/actions";

type FinanceAction = (
  previousState: FinanceActionState,
  formData: FormData,
) => Promise<FinanceActionState>;

type FinanceActionFormProps = Omit<ComponentProps<"form">, "action"> & {
  action: FinanceAction;
  onSuccess?: () => void;
};

const initialState: FinanceActionState = { message: "", success: false };

export function FinanceActionForm({
  action,
  children,
  onSuccess,
  ...props
}: FinanceActionFormProps) {
  const [, formAction] = useActionState(
    async (
      previousState: FinanceActionState,
      formData: FormData,
    ): Promise<FinanceActionState> => {
      const state = await action(previousState, formData);
      if (state.message && state.success) {
        toast.success(state.message);
      } else if (state.message) {
        toast.error(state.message);
      }
      if (state.success) onSuccess?.();
      return state;
    },
    initialState,
  );

  return (
    <form action={formAction} {...props}>
      {children}
    </form>
  );
}
