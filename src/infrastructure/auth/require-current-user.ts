import "server-only";

import { redirect } from "next/navigation";
import { auth } from "@/infrastructure/auth/better-auth";

export async function requireCurrentUser() {
  const { data, error } = await auth.getSession();

  if (error) {
    throw new Error("Unable to verify the current session.");
  }

  if (!data?.user) {
    redirect("/landing-page");
  }

  return data.user;
}
