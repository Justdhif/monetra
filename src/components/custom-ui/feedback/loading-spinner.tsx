import { LoaderCircle } from "lucide-react";
import { cn } from "@/lib/utils";

export function LoadingSpinner({
  label,
  className,
}: {
  label: string;
  className?: string;
}) {
  return (
    <div
      aria-live="polite"
      className={cn("flex flex-col items-center gap-3 text-center", className)}
      role="status"
    >
      <LoaderCircle
        aria-hidden="true"
        className="size-6 animate-spin text-primary"
      />
      <span className="text-sm text-muted-foreground">{label}</span>
    </div>
  );
}
