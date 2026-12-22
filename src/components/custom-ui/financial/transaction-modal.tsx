"use client";

import { type ComponentProps, useSyncExternalStore } from "react";
import { TransactionDialog } from "@/components/custom-ui/financial/transaction-dialog";
import { TransactionSheet } from "@/components/custom-ui/financial/transaction-sheet";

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

export function TransactionModal(
  props: ComponentProps<typeof TransactionDialog>,
) {
  const isDesktop = useSyncExternalStore(
    subscribeDesktopQuery,
    getDesktopSnapshot,
    getServerDesktopSnapshot,
  );

  if (isDesktop) {
    return <TransactionDialog {...props} />;
  }

  return <TransactionSheet {...props} />;
}
