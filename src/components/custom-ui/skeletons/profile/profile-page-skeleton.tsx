import { Skeleton } from "@/components/ui/skeleton";

export function ProfilePageSkeleton() {
  return (
    <main aria-busy="true" className="mx-auto w-full max-w-5xl px-4 pb-24 pt-4 sm:px-7 lg:px-10 lg:pb-10 lg:pt-10">
      <p className="sr-only" role="status">Loading profile</p>
      <Skeleton className="hidden h-9 w-40 lg:block" />
      <Skeleton className="mt-0 h-72 rounded-2xl lg:mt-7" />
      <Skeleton className="mt-6 h-96 rounded-2xl" />
    </main>
  );
}
