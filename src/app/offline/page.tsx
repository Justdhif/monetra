import Link from "next/link";

export default function OfflinePage() {
  return (
    <main className="mx-auto flex min-h-screen w-full max-w-3xl flex-col justify-center px-6 py-16">
      <p className="text-sm font-medium uppercase tracking-[0.16em] text-primary">
        Monetra
      </p>
      <h1 className="mt-5 text-3xl font-semibold tracking-tight sm:text-4xl">
        You&apos;re offline
      </h1>
      <p className="mt-4 max-w-xl text-base leading-7 text-muted-foreground">
        The app shell is available, but private financial information is not
        stored for offline use. Reconnect to continue.
      </p>
      <Link
        className="mt-8 inline-flex min-h-11 w-fit items-center rounded-lg bg-primary px-5 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
        href="/"
      >
        Try again
      </Link>
    </main>
  );
}
