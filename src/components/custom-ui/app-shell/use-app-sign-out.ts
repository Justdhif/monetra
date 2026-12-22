"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { authClient } from "@/infrastructure/auth/auth-client";

export function useAppSignOut() {
  const router = useRouter();
  const [signOutError, setSignOutError] = useState(false);

  async function signOut() {
    setSignOutError(false);
    try {
      const result = await authClient.signOut();
      if (result.error) {
        setSignOutError(true);
        return;
      }

      router.replace("/login");
    } catch (error) {
      console.error("Unable to sign out.", error);
      setSignOutError(true);
    }
  }

  return { signOut, signOutError };
}
