import { Skeleton } from "@/components/ui/skeleton";

export function AccountDetailPageSkeleton() {
  return (
    <main
      aria-busy="true"
      aria-describedby="account-detail-loading-status"
      className="mx-auto w-full max-w-7xl px-4 pb-24 pt-4 sm:px-7 lg:px-10 lg:pb-10 lg:pt-10"
    >
      <p className="sr-only" id="account-detail-loading-status" role="status">
        Loading account details
      </p>
      <header className="hidden items-end justify-between gap-4 lg:flex">
        <div className="space-y-2">
          <Skeleton className="h-4 w-56" />
          <Skeleton className="h-9 w-36" />
        </div>
        <Skeleton className="h-11 w-36 rounded-xl" />
      </header>

      <div className="mt-6 grid items-stretch gap-5 lg:grid-cols-[minmax(17rem,0.38fr)_minmax(0,0.62fr)]">
        <div className="hidden space-y-3 lg:block">
          <div className="flex gap-2">
            <Skeleton className="h-11 flex-1 rounded-xl" />
            <Skeleton className="size-11 rounded-xl" />
          </div>
          {[0, 1, 2].map((item) => (
            <Skeleton className="h-20 rounded-2xl" key={item} />
          ))}
        </div>

        <section className="fixed inset-0 z-50 flex min-h-0 flex-col bg-background pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)] lg:static lg:z-auto lg:h-[calc(100dvh-12rem)] lg:overflow-hidden lg:rounded-2xl lg:border lg:border-border lg:bg-surface lg:pt-0 lg:pb-0">
          <header className="flex shrink-0 items-center gap-3 border-b border-border px-4 py-3 sm:px-5">
            <Skeleton className="size-10 shrink-0 rounded-xl lg:hidden" />
            <Skeleton className="size-10 shrink-0 rounded-xl" />
            <div className="min-w-0 flex-1 space-y-2">
              <Skeleton className="h-5 w-40" />
              <Skeleton className="h-3 w-28" />
            </div>
            <Skeleton className="size-10 rounded-xl" />
          </header>
          <div className="min-h-0 flex-1 space-y-6 overflow-hidden px-4 py-5 sm:px-5">
            <Skeleton className="h-28 rounded-2xl" />
            <Skeleton className="h-28 rounded-2xl" />
            <Skeleton className="h-64 rounded-2xl" />
          </div>
          <Skeleton className="m-4 h-11 shrink-0 rounded-xl sm:mx-5" />
        </section>
      </div>
    </main>
  );
}
