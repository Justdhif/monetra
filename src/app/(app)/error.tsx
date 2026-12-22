"use client";

import Link from "next/link";
import { Button } from "@/components/ui/button";

export default function AppError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <main className="mx-auto flex min-h-[65vh] max-w-xl flex-col justify-center px-5 py-16">
      <p className="text-sm font-medium text-destructive">Something went wrong</p>
      <h1 className="mt-2 text-2xl font-semibold">This page could not be loaded</h1>
      <p className="mt-3 text-sm leading-6 text-muted-foreground">
        Your financial data was not changed. Retry the request or return to your overview.
      </p>
      {error.digest ? (
        <p className="mt-2 text-xs text-muted-foreground">
          Reference: {error.digest}
        </p>
      ) : null}
      <div className="mt-6 flex flex-wrap gap-3">
        <Button className="min-h-11" onClick={reset} type="button">
          Try again
        </Button>
        <Link
          className="inline-flex min-h-11 items-center rounded-lg border border-border px-4 text-sm font-medium hover:bg-surface-hover focus-visible:outline-2 focus-visible:outline-ring"
          href="/"
        >
          Overview
        </Link>
      </div>
    </main>
  );
}
