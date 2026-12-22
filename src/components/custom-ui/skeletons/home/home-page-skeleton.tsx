import { Skeleton } from "@/components/ui/skeleton";

const skeletonItems = ["first", "second", "third"];

export function HomePageSkeleton() {
  return (
    <main
      aria-busy="true"
      aria-describedby="home-page-loading-status"
      className="mx-auto flex min-h-screen w-full max-w-7xl flex-col px-5 py-5 sm:px-8 lg:px-12"
    >
      <p className="sr-only" id="home-page-loading-status" role="status">
        Loading page content
      </p>

      <header className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <Skeleton className="size-10 rounded-xl" />
          <Skeleton className="h-5 w-24" />
        </div>
        <Skeleton className="size-11 rounded-lg" />
      </header>

      <section className="flex flex-1 flex-col justify-center py-16 sm:py-24">
        <Skeleton className="h-4 w-48" />
        <Skeleton className="mt-5 h-12 w-full max-w-3xl sm:h-16" />
        <Skeleton className="mt-3 h-12 w-4/5 max-w-2xl sm:h-8" />
        <Skeleton className="mt-6 h-5 w-full max-w-2xl" />
        <Skeleton className="mt-2 h-5 w-4/5 max-w-xl" />
        <div className="mt-8 flex flex-wrap gap-4">
          <Skeleton className="h-11 w-40 rounded-lg" />
          <Skeleton className="h-11 w-36 rounded-lg" />
        </div>
      </section>

      <section
        aria-hidden="true"
        className="border-t border-border py-8 sm:py-10"
      >
        <Skeleton className="h-4 w-36" />
        <div className="mt-6 grid gap-8 sm:grid-cols-2 lg:grid-cols-3 lg:gap-10">
          {skeletonItems.map((item) => (
            <div className="space-y-3" key={item}>
              <Skeleton className="h-3 w-8" />
              <Skeleton className="h-5 w-3/4" />
              <Skeleton className="h-4 w-full" />
              <Skeleton className="h-4 w-5/6" />
            </div>
          ))}
        </div>
      </section>

      <footer className="border-t border-border py-5">
        <Skeleton className="h-3 w-64 max-w-full" />
      </footer>
    </main>
  );
}
