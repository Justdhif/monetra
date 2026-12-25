import { Skeleton } from "@/components/ui/skeleton";

export function AccountsPageSkeleton() {
  return (
    <main
      aria-busy="true"
      aria-describedby="accounts-loading-status"
      className="mx-auto w-full max-w-7xl px-4 pb-24 pt-4 sm:px-7 lg:px-10 lg:pb-10 lg:pt-10"
    >
      <p className="sr-only" id="accounts-loading-status" role="status">
        Loading accounts
      </p>
      <header className="flex items-end justify-between gap-4">
        <div className="space-y-2">
          <Skeleton className="h-4 w-56" />
          <Skeleton className="h-9 w-36" />
        </div>
        <Skeleton className="hidden h-11 w-36 rounded-xl lg:block" />
      </header>

      <div className="mt-6 grid gap-5 lg:grid-cols-[minmax(17rem,0.38fr)_minmax(0,0.62fr)]">
        <div className="space-y-3">
          <div className="flex gap-2">
            <Skeleton className="h-11 flex-1 rounded-xl" />
            <Skeleton className="size-11 rounded-xl" />
          </div>
          <Skeleton className="h-4 w-32" />
          {[0, 1, 2].map((item) => (
            <Skeleton className="h-20 rounded-2xl" key={item} />
          ))}
        </div>
        <Skeleton className="hidden h-96 rounded-2xl lg:block" />
      </div>
    </main>
  );
}
