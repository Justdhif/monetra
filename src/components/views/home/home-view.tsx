import Image from "next/image";
import Link from "next/link";
import { AuthSessionAction } from "@/components/custom-ui/auth/auth-session-action";
import { ThemeToggle } from "@/components/custom-ui/theme/theme-toggle";

const foundationItems = [
  {
    number: "01",
    title: "Full-stack foundation",
    description:
      "Next.js App Router, TypeScript, server routes, and a clean starting structure.",
  },
  {
    number: "02",
    title: "Private by default",
    description:
      "Neon, Drizzle, and Better Auth are ready to connect through server-only configuration.",
  },
  {
    number: "03",
    title: "Installable PWA",
    description:
      "Manifest, service worker, offline shell, and system-aware light and dark themes.",
  },
];

export function HomeView() {
  return (
    <main className="mx-auto flex min-h-screen w-full max-w-7xl flex-col px-5 py-5 sm:px-8 lg:px-12">
      <header className="flex items-center justify-between">
        <Link
          aria-label="Monetra home"
          className="flex items-center gap-3 rounded-md focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring"
          href="/"
        >
          <Image
            alt=""
            className="size-10 rounded-xl"
            height={40}
            priority
            src="/icons/monetra-icon-192.png"
            width={40}
          />
          <span className="text-lg font-semibold tracking-tight">Monetra</span>
        </Link>
        <ThemeToggle />
      </header>

      <section className="flex flex-1 flex-col justify-center py-16 sm:py-24">
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-primary">
          Personal finance workspace
        </p>
        <h1 className="mt-5 max-w-3xl text-4xl font-semibold tracking-tight text-foreground sm:text-6xl">
          A calmer way to understand your money.
        </h1>
        <p className="mt-6 max-w-2xl text-base leading-7 text-muted-foreground sm:text-lg sm:leading-8">
          Your Monetra project foundation is ready. Connect your database and
          start building the private financial tools described in the project
          brief.
        </p>
        <div className="mt-8 flex flex-wrap items-center gap-x-6 gap-y-3">
          <AuthSessionAction />
          <Link
            className="inline-flex min-h-11 items-center text-sm font-medium text-foreground underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring"
            href="#foundation"
          >
            Explore the foundation
          </Link>
        </div>
      </section>

      <section
        aria-labelledby="foundation-heading"
        className="border-t border-border py-8 sm:py-10"
        id="foundation"
      >
        <h2
          className="text-sm font-medium text-muted-foreground"
          id="foundation-heading"
        >
          Project foundation
        </h2>
        <div className="mt-6 grid gap-8 sm:grid-cols-2 lg:grid-cols-3 lg:gap-10">
          {foundationItems.map((item) => (
            <article key={item.number}>
              <p className="text-xs font-semibold tabular-nums text-primary">
                {item.number}
              </p>
              <h3 className="mt-3 text-base font-semibold">{item.title}</h3>
              <p className="mt-2 text-sm leading-6 text-muted-foreground">
                {item.description}
              </p>
            </article>
          ))}
        </div>
      </section>

      <footer className="border-t border-border py-5 text-xs text-muted-foreground">
        Monetra · Built for clarity, privacy, and everyday use.
      </footer>
    </main>
  );
}
