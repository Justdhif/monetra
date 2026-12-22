import { Skeleton } from "@/components/ui/skeleton";

export function InsightsPageSkeleton() {
  return (
    <main aria-busy="true" className="mx-auto w-full max-w-7xl px-4 pb-24 pt-7 sm:px-7 lg:px-10 lg:pb-10 lg:pt-10">
      <p className="sr-only" role="status">Loading insights</p>
      <Skeleton className="h-9 w-40" />
      <Skeleton className="mt-6 h-12 w-full max-w-lg" />
      <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {[1, 2, 3].map((item) => (
          <Skeleton className="h-40 rounded-2xl" key={item} />
        ))}
      </div>
      <Skeleton className="mt-8 h-72 rounded-2xl" />
    </main>
  );
}
