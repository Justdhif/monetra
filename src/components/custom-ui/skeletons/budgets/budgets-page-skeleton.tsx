import { Skeleton } from "@/components/ui/skeleton";

export function BudgetsPageSkeleton() {
  return (
    <main aria-busy="true" className="mx-auto w-full max-w-7xl px-4 pb-24 pt-7 sm:px-7 lg:px-10 lg:pb-10 lg:pt-10">
      <p className="sr-only" role="status">Loading budgets</p>
      <div className="flex items-end justify-between gap-4">
        <Skeleton className="h-9 w-44" />
        <Skeleton className="h-11 w-36 rounded-xl" />
      </div>
      <div className="mt-7 grid gap-8 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <div>
          <Skeleton className="h-64 rounded-2xl" />
          <div className="mt-8 space-y-5">
            <Skeleton className="h-11 w-full rounded-xl lg:hidden" />
            {[1, 2, 3].map((item) => (
              <div className="space-y-3 border-b border-border pb-5" key={item}>
                <Skeleton className="h-6 w-40" />
                <Skeleton className="h-4 w-56" />
                <Skeleton className="h-2 w-full rounded-full" />
              </div>
            ))}
          </div>
        </div>
        <Skeleton className="hidden h-96 rounded-2xl lg:block" />
      </div>
    </main>
  );
}
