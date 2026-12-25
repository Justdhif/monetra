import { Suspense } from "react";
import type { ReactNode } from "react";
import Link from "next/link";
import {
  AppHeader,
  AppNavigation,
  AppNavigationFallback,
} from "@/components/custom-ui/app-shell/app-navigation";
import { MobilePageHeaderProvider } from "@/components/custom-ui/app-shell/mobile-page-header-portal";

export default function AppLayout({
  children,
}: Readonly<{ children: ReactNode }>) {
  return (
    <div className="flex h-dvh flex-col overflow-hidden text-foreground lg:flex-row">
      <Suspense fallback={<AppNavigationFallback />}>
        <AppNavigation />
      </Suspense>
      <Link
        className="sr-only fixed left-4 top-4 z-50 rounded-lg bg-primary px-4 py-3 text-primary-foreground focus:not-sr-only"
        href="#main-content"
      >
        Skip to content
      </Link>
      <div className="flex min-h-0 min-w-0 flex-1 flex-col lg:pl-64">
        <MobilePageHeaderProvider>
          <AppHeader />
          <div
            className="min-h-0 flex-1 overflow-y-auto overscroll-contain pb-4 lg:pb-0"
            id="main-content"
            tabIndex={-1}
          >
            {children}
          </div>
        </MobilePageHeaderProvider>
      </div>
    </div>
  );
}
