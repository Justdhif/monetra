"use client";

import { Pencil, Plus } from "lucide-react";
import {
  type ComponentProps,
  type ReactNode,
  useCallback,
  useState,
  useSyncExternalStore,
} from "react";
import { AccountForm } from "@/components/custom-ui/financial/account-form";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";

const DESKTOP_MEDIA_QUERY = "(min-width: 768px)";
type Account = ComponentProps<typeof AccountForm>["account"];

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

export function AccountModal({
  account,
  defaultCurrency,
  triggerClassName,
  triggerContent,
  onOpenChange,
  onSuccess,
}: {
  account?: Account;
  defaultCurrency: string;
  triggerClassName?: string;
  triggerContent?: ReactNode;
  onOpenChange?: (open: boolean) => void;
  onSuccess?: () => void;
}) {
  const [open, setOpen] = useState(false);
  const isDesktop = useSyncExternalStore(
    subscribeDesktopQuery,
    getDesktopSnapshot,
    getServerDesktopSnapshot,
  );
  const handleOpenChange = useCallback(
    (nextOpen: boolean) => {
      setOpen(nextOpen);
      onOpenChange?.(nextOpen);
    },
    [onOpenChange],
  );
  const handleSuccess = useCallback(() => {
    handleOpenChange(false);
    onSuccess?.();
  }, [handleOpenChange, onSuccess]);
  const actionLabel = account ? "Edit account" : "Add account";
  const actionDescription = account
    ? "Update the account name, type, initial balance, or currency."
    : "Add an account to track its balance and activity.";

  if (isDesktop) {
    return (
      <Dialog onOpenChange={handleOpenChange} open={open}>
        <DialogTrigger
          render={
            <Button
              className={triggerClassName}
              type="button"
              variant="default"
            />
          }
        >
          {triggerContent ?? (account ? (
            <Pencil aria-hidden="true" className="size-4" />
          ) : (
            <Plus aria-hidden="true" className="size-4" />
          ))}
          {triggerContent ? null : actionLabel}
        </DialogTrigger>
        <DialogContent
          className="z-[101] max-h-[90dvh] overflow-y-auto rounded-2xl border border-border bg-surface p-6 sm:max-w-xl"
        >
          <DialogHeader>
            <DialogTitle>{actionLabel}</DialogTitle>
            <DialogDescription>{actionDescription}</DialogDescription>
          </DialogHeader>
          <AccountForm
            account={account}
            defaultCurrency={defaultCurrency}
            onSuccess={handleSuccess}
          />
        </DialogContent>
      </Dialog>
    );
  }

  return (
    <Sheet onOpenChange={handleOpenChange} open={open}>
      <SheetTrigger
        render={
          <Button
            className={triggerClassName}
            type="button"
            variant="default"
          />
        }
      >
        {triggerContent ?? (account ? (
          <Pencil aria-hidden="true" className="size-4" />
        ) : (
          <Plus aria-hidden="true" className="size-4" />
        ))}
        {triggerContent ? null : actionLabel}
      </SheetTrigger>
      <SheetContent
        className="z-[101] gap-0 bg-surface p-0"
        side="bottom"
      >
        <SheetHeader className="shrink-0 border-b border-border px-5 pb-3 pt-1">
          <SheetTitle>{actionLabel}</SheetTitle>
          <SheetDescription>{actionDescription}</SheetDescription>
        </SheetHeader>
        <AccountForm
          account={account}
          defaultCurrency={defaultCurrency}
          fixedFooter
          onSuccess={handleSuccess}
        />
      </SheetContent>
    </Sheet>
  );
}
