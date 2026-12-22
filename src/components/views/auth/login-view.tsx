import Image from "next/image";
import { GoogleSignInButton } from "@/components/custom-ui/auth/google-sign-in-button";

export function LoginView() {
  return (
    <main className="relative flex min-h-screen w-full items-center justify-center px-6 py-12">
      <div className="flex w-full max-w-sm flex-col items-center text-center">
        <Image
          alt="Monetra"
          className="size-14 rounded-2xl"
          height={56}
          priority
          src="/icons/monetra-icon-192.png"
          width={56}
        />

        <h1 className="mt-6 text-3xl font-semibold tracking-tight text-foreground sm:text-4xl">
          Sign in to Monetra
        </h1>

        <p className="mt-3 max-w-xs text-sm leading-6 text-muted-foreground sm:text-base">
          A calmer way to track your balances, cash flow, and budgets.
        </p>

        <div className="mt-8 w-full">
          <GoogleSignInButton />
        </div>
      </div>
    </main>
  );
}
