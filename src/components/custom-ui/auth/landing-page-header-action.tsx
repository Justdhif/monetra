"use client";

import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { authClient } from "@/infrastructure/auth/auth-client";

const linkClassName =
  "inline-flex min-h-11 items-center gap-1 rounded-lg px-3 text-sm font-medium text-foreground transition-colors hover:bg-surface-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring";

export function LandingPageHeaderAction() {
  const { data: session, isPending } = authClient.useSession();

  if (isPending) {
    return (
      <span
        aria-live="polite"
        className="inline-flex min-h-11 items-center px-3 text-sm text-muted-foreground"
      >
        Memeriksa sesi...
      </span>
    );
  }

  const isAuthenticated = Boolean(session?.user);

  return (
    <Link
      className={linkClassName}
      href={isAuthenticated ? "/" : "/login"}
    >
      {isAuthenticated ? "Ke dashboard" : "Masuk"}
      <ChevronRight aria-hidden="true" className="size-4" />
    </Link>
  );
}
