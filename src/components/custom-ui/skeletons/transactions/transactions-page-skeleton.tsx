import { Skeleton } from "@/components/ui/skeleton";

export function TransactionsPageSkeleton() {
  return (
    <main
      aria-busy="true"
      className="mx-auto w-full max-w-7xl px-4 pb-24 pt-7 sm:px-7 lg:px-10 lg:pb-10 lg:pt-10"
    >
      <p className="sr-only" role="status">
        Loading transactions
      </p>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="space-y-2">
          <Skeleton className="h-4 w-44" />
          <Skeleton className="h-9 w-48" />
        </div>
        <Skeleton className="h-11 w-40 rounded-xl" />
      </div>
      <div className="mt-7">
        <Skeleton className="h-136 rounded-2xl" />
      </div>
    </main>
  );
}
