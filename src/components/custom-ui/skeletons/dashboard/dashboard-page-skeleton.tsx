import { Skeleton } from "@/components/ui/skeleton";

export function DashboardPageSkeleton() {
  return (
    <main
      aria-busy="true"
      aria-describedby="dashboard-loading-status"
      className="mx-auto w-full max-w-7xl px-4 pb-24 pt-7 sm:px-7 lg:px-10 lg:pb-10 lg:pt-10"
    >
      <p className="sr-only" id="dashboard-loading-status" role="status">
        Loading your financial overview
      </p>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="space-y-2">
          <Skeleton className="h-3.5 w-44" />
          <Skeleton className="h-9 w-36" />
        </div>
        <div className="flex gap-2.5">
          <Skeleton className="h-11 w-28 rounded-xl" />
          <Skeleton className="h-11 w-36 rounded-xl" />
        </div>
      </div>

      <div className="mt-7 space-y-3 py-2">
        <Skeleton className="h-4 w-32" />
        <Skeleton className="h-10 w-60" />
        <Skeleton className="h-4 w-52" />
        <div className="flex gap-3 overflow-hidden pt-3">
          <Skeleton className="h-16 w-48 shrink-0 rounded-xl" />
          <Skeleton className="h-16 w-48 shrink-0 rounded-xl" />
        </div>
      </div>

      <div className="-mx-4 mt-5 flex snap-x snap-mandatory scroll-px-4 gap-3 overflow-x-auto px-4 pb-1 sm:mx-0 sm:grid sm:grid-cols-3 sm:gap-4 sm:overflow-visible sm:px-0 sm:pb-0 sm:scroll-px-0">
        <Skeleton className="h-28 min-w-[78%] shrink-0 rounded-2xl sm:min-w-0" />
        <Skeleton className="h-28 min-w-[78%] shrink-0 rounded-2xl sm:min-w-0" />
        <Skeleton className="h-28 min-w-[78%] shrink-0 rounded-2xl sm:min-w-0" />
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-12">
        <Skeleton className="h-80 rounded-2xl lg:col-span-7" />
        <Skeleton className="h-80 rounded-2xl lg:col-span-5" />
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-12">
        <Skeleton className="h-64 rounded-2xl lg:col-span-7" />
        <Skeleton className="h-64 rounded-2xl lg:col-span-5" />
      </div>
    </main>
  );
}
