"use client";

import { type ComponentProps, useSyncExternalStore } from "react";
import { BudgetDialog } from "@/components/custom-ui/financial/budget-dialog";
import { BudgetSheet } from "@/components/custom-ui/financial/budget-sheet";

const DESKTOP_MEDIA_QUERY = "(min-width: 768px)";

function subscribeDesktopQuery(callback: () => void) {
  const media = window.matchMedia(DESKTOP_MEDIA_QUERY);
  media.addEventListener("change", callback);
  return () => media.removeEventListener("change", callback);
}

function getDesktopSnapshot() {
  return window.matchMedia(DESKTOP_MEDIA_QUERY).matches;
}

function getServerDesktopSnapshot() {
  return true;
}

export function BudgetModal(props: ComponentProps<typeof BudgetDialog>) {
  const isDesktop = useSyncExternalStore(
    subscribeDesktopQuery,
    getDesktopSnapshot,
    getServerDesktopSnapshot,
  );

  return isDesktop ? <BudgetDialog {...props} /> : <BudgetSheet {...props} />;
}
