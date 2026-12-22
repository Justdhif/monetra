"use client";

import { useEffect } from "react";
import { toast } from "sonner";
import type { FinanceActionState } from "@/app/(app)/actions";

export function useFinanceActionToast(state: FinanceActionState) {
  useEffect(() => {
    if (state.success && state.message) {
      toast.success(state.message);
    }
  }, [state]);
}
