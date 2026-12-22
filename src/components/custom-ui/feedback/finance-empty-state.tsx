import type { ReactNode } from "react";
import type { LucideIcon } from "lucide-react";
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty";
import { cn } from "@/lib/utils";

export function FinanceEmptyState({
  title,
  description,
  icon: Icon,
  className,
  children,
  headingLevel = 2,
}: {
  title: string;
  description: string;
  icon: LucideIcon;
  className?: string;
  children?: ReactNode;
  headingLevel?: 2 | 3;
}) {
  return (
    <Empty
      className={cn(
        "flex-none rounded-xl border border-dashed border-border bg-background text-foreground",
        className,
      )}
    >
      <EmptyHeader>
        <EmptyMedia
          className="mb-1 size-10 rounded-xl bg-primary-muted text-primary"
          variant="icon"
        >
          <Icon aria-hidden="true" className="size-5" />
        </EmptyMedia>
        <EmptyTitle
          aria-level={headingLevel}
          className="text-sm font-semibold"
          role="heading"
        >
          {title}
        </EmptyTitle>
        <EmptyDescription className="max-w-md text-pretty">
          {description}
        </EmptyDescription>
      </EmptyHeader>
      {children ? <EmptyContent>{children}</EmptyContent> : null}
    </Empty>
  );
}
