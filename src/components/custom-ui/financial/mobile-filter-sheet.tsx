"use client";

import type { ReactNode } from "react";
import { Filter, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetClose,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";

export function MobileFilterSheet({
  children,
  footer,
  title,
  triggerLabel,
  triggerVariant = "outline",
}: {
  children: ReactNode;
  footer?: ReactNode;
  title: string;
  triggerLabel: string;
  triggerVariant?: "outline" | "secondary";
}) {
  return (
    <Sheet>
      <SheetTrigger
        render={
          <Button
            aria-label={triggerLabel}
            className="size-11"
            size="icon-lg"
            type="button"
            variant={triggerVariant}
          />
        }
      >
        <Filter aria-hidden="true" />
      </SheetTrigger>
      <SheetContent
        className="gap-0 bg-surface p-0"
        side="bottom"
        showCloseButton={false}
      >
        <SheetHeader className="shrink-0 border-b border-border px-5 pb-3 pt-1">
          <div className="flex items-center justify-between gap-4">
            <SheetTitle>{title}</SheetTitle>
            <SheetClose
              render={
                <Button
                  aria-label={`Close ${title.toLowerCase()}`}
                  className="size-11"
                  size="icon-lg"
                  type="button"
                  variant="ghost"
                />
              }
            >
              <X aria-hidden="true" />
            </SheetClose>
          </div>
        </SheetHeader>
        <div className="min-h-0 flex-1 overflow-y-auto px-5 pb-4 pt-4">
          {children}
        </div>
        {footer ? (
          <div className="shrink-0 border-t border-border bg-surface px-5 pb-[calc(env(safe-area-inset-bottom)+1rem)] pt-4">
            {footer}
          </div>
        ) : null}
      </SheetContent>
    </Sheet>
  );
}
