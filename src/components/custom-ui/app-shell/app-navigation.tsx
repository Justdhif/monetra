"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  ChartNoAxesCombined,
  LayoutDashboard,
  LogOut,
  PiggyBank,
  Plus,
  ReceiptText,
  UserRound,
  WalletCards,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { authClient } from "@/infrastructure/auth/auth-client";
import { cn } from "@/lib/utils";
import { Skeleton } from "@/components/ui/skeleton";
import { useAppSignOut } from "@/components/custom-ui/app-shell/use-app-sign-out";
import { UserAvatar } from "@/components/custom-ui/auth/user-avatar";
import {
  MobilePageHeaderActionSlot,
} from "@/components/custom-ui/app-shell/mobile-page-header-portal";

const navigationItems = [
  { href: "/", label: "Overview", icon: LayoutDashboard },
  { href: "/accounts", label: "Accounts", icon: WalletCards },
  { href: "/transactions", label: "Transactions", icon: ReceiptText },
  { href: "/budgets", label: "Budgets", icon: PiggyBank },
  { href: "/insights", label: "Insights", icon: ChartNoAxesCombined },
  { href: "/profile", label: "Profile", icon: UserRound },
];

const mobileNavigationItems = [
  { href: "/", label: "Overview", icon: LayoutDashboard },
  { href: "/accounts", label: "Accounts", icon: WalletCards },
  {
    href: "/transactions",
    label: "Transaction",
    icon: ReceiptText,
    featured: true,
  },
  { href: "/budgets", label: "Budgets", icon: PiggyBank },
  { href: "/insights", label: "Insights", icon: ChartNoAxesCombined },
];

export function AppNavigationFallback() {
  return (
    <div aria-busy="true">
      <p className="sr-only" role="status">Loading application navigation</p>
      <aside
        aria-hidden="true"
        className="fixed inset-y-0 left-0 z-30 hidden w-64 flex-col border-r border-border bg-surface px-7 py-7 lg:flex"
      >
        <Skeleton className="h-10 w-36 rounded-xl" />
        <div className="mt-12 space-y-3">
          {[1, 2, 3, 4, 5, 6].map((item) => (
            <Skeleton className="h-11 w-full rounded-xl" key={item} />
          ))}
        </div>
      </aside>
    </div>
  );
}

export function AppNavigation() {
  const pathname = usePathname();
  const { data: session } = authClient.useSession();
  const { signOut, signOutError } = useAppSignOut();

  return (
    <>
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 flex-col border-r border-border bg-surface px-5 py-6 lg:flex">
        <Link aria-label="Monetra overview" className="flex items-center gap-3 px-2" href="/">
          <span className="grid size-10 place-items-center rounded-xl bg-primary text-lg font-bold text-primary-foreground">
            M
          </span>
          <span className="text-lg font-semibold tracking-tight">Monetra</span>
        </Link>

        <Link
          className="mt-6 inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-primary px-4 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
          href="/transactions#add-transaction"
        >
          <Plus aria-hidden="true" className="size-4" />
          Quick add
        </Link>

        <nav aria-label="Main navigation" className="mt-6 space-y-1">
          {navigationItems.map(({ href, label, icon: Icon }) => {
            const active = pathname === href || (href !== "/" && pathname.startsWith(`${href}/`));
            return (
              <Link
                aria-current={active ? "page" : undefined}
                className={cn(
                  "flex min-h-11 items-center gap-3 rounded-xl px-3 text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
                  active
                    ? "bg-primary-muted text-primary"
                    : "text-muted-foreground hover:bg-surface-hover hover:text-foreground",
                )}
                href={href}
                key={href}
              >
                <Icon aria-hidden="true" className="size-4.5" />
                {label}
              </Link>
            );
          })}
        </nav>

        <div className="mt-auto space-y-4">
          {signOutError ? (
            <p className="text-xs text-destructive" role="alert">
              Sign out failed. Please try again.
            </p>
          ) : null}
          <div className="flex items-center justify-between gap-2 border-t border-border pt-4">
            <div className="min-w-0">
              <p className="truncate text-sm font-medium">
                {session?.user.name || "Your workspace"}
              </p>
              <p className="truncate text-xs text-muted-foreground">
                {session?.user.email}
              </p>
            </div>
            <div className="flex items-center gap-1">
              <Button
                aria-label="Sign out"
                className="size-10"
                onClick={signOut}
                size="icon"
                title="Sign out"
                type="button"
                variant="ghost"
              >
                <LogOut aria-hidden="true" />
              </Button>
            </div>
          </div>
        </div>
      </aside>

      <nav
        aria-label="Mobile navigation"
        className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-5 border-t border-border bg-surface px-2 pb-[env(safe-area-inset-bottom)] pt-1 lg:hidden"
      >
        {mobileNavigationItems.map(({ href, label, icon: Icon, featured }) => {
          const active = pathname === href || (href !== "/" && pathname.startsWith(`${href}/`));
          return (
            <Link
              aria-current={active ? "page" : undefined}
              className={cn(
                "relative flex min-h-14 flex-col items-center justify-center gap-1 rounded-lg text-[11px] font-medium focus-visible:outline-2 focus-visible:outline-ring",
                active ? "text-primary" : "text-muted-foreground",
              )}
              href={href}
              key={href}
            >
              <span className="relative grid size-6 place-items-center">
                {featured ? (
                  <span
                    className={cn(
                      "absolute left-1/2 top-0 grid size-14 -translate-x-1/2 -translate-y-9 place-items-center rounded-full border-4 border-surface ring-1 ring-border transition-colors",
                      active
                        ? "bg-primary text-primary-foreground"
                        : "bg-surface-hover text-muted-foreground",
                    )}
                  >
                    <Icon aria-hidden="true" className="size-6" />
                  </span>
                ) : (
                  <Icon aria-hidden="true" className="size-5" />
                )}
              </span>
              {label}
            </Link>
          );
        })}
      </nav>
    </>
  );
}

export function AppHeader() {
  const { data: session } = authClient.useSession();

  return (
    <header
      aria-label="Application header"
      className="flex h-16 shrink-0 items-center gap-2 border-b border-border bg-background/95 px-3 backdrop-blur lg:hidden"
    >
      <Link
        aria-label="Monetra overview"
        className="flex min-w-0 flex-1 items-center gap-2.5"
        href="/"
      >
        <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-primary text-base font-bold text-primary-foreground">
          M
        </span>
        <span className="truncate font-semibold tracking-tight">Monetra</span>
      </Link>
      <div className="ml-auto flex shrink-0 items-center gap-2">
        <MobilePageHeaderActionSlot />
        <Link
          aria-label="Open profile"
          className="inline-flex size-10 items-center justify-center rounded-full focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
          href="/profile"
          title="Profile"
        >
          <UserAvatar
            email={session?.user.email}
            name={session?.user.name}
            size={40}
            src={session?.user.image}
          />
        </Link>
      </div>
    </header>
  );
}
