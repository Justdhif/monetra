import { Skeleton } from "@/components/ui/skeleton";

export function ReportsPageSkeleton() {
  return (
    <main aria-busy="true" className="mx-auto w-full max-w-5xl px-4 pb-24 pt-7 sm:px-7 lg:px-10 lg:pb-10 lg:pt-10">
      <p className="sr-only" role="status">Loading report</p>
      <Skeleton className="h-9 w-52" />
      <div className="mt-6 grid gap-4 sm:grid-cols-2">
        <Skeleton className="h-48 rounded-2xl" />
        <Skeleton className="h-48 rounded-2xl" />
      </div>
    </main>
  );
}
