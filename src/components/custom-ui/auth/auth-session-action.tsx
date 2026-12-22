"use client";

import Link from "next/link";
import { useState } from "react";
import { UserAvatar } from "@/components/custom-ui/auth/user-avatar";
import { Button } from "@/components/ui/button";
import { authClient } from "@/infrastructure/auth/auth-client";

export function AuthSessionAction() {
  const { data: session, isPending } = authClient.useSession();
  const [isSigningOut, setIsSigningOut] = useState(false);

  async function handleSignOut() {
    setIsSigningOut(true);

    try {
      await authClient.signOut();
    } finally {
      setIsSigningOut(false);
    }
  }

  if (isPending) {
    return (
      <span className="inline-flex min-h-11 items-center text-sm text-muted-foreground">
        Checking session...
      </span>
    );
  }

  if (session?.user) {
    return (
      <div className="flex flex-wrap items-center gap-3">
        <div className="flex items-center gap-2.5">
          <UserAvatar
            email={session.user.email}
            name={session.user.name}
            src={session.user.image}
          />
          <div className="flex flex-col">
            <span className="text-sm font-medium leading-tight text-foreground">
              {session.user.name || session.user.email}
            </span>
            {session.user.name && session.user.email ? (
              <span className="text-xs text-muted-foreground">
                {session.user.email}
              </span>
            ) : null}
          </div>
        </div>
        <Button
          className="min-h-11 px-4"
          disabled={isSigningOut}
          onClick={handleSignOut}
          type="button"
          variant="outline"
        >
          {isSigningOut ? "Signing out..." : "Sign out"}
        </Button>
      </div>
    );
  }

  return (
    <Link
      className="inline-flex min-h-11 items-center rounded-lg bg-primary px-5 text-sm font-medium text-primary-foreground transition-colors hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
      href="/login"
    >
      Sign in with Google
    </Link>
  );
}
