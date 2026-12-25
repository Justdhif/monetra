import { Suspense } from "react";
import { connection } from "next/server";
import { AccountsView } from "@/components/views/accounts/accounts-view";
import { AccountsPageSkeleton } from "@/components/custom-ui/skeletons/accounts/accounts-page-skeleton";
import { requireCurrentUser } from "@/infrastructure/auth/require-current-user";
import {
  getAccounts,
  getUserProfile,
} from "@/infrastructure/database/repositories/finance-repository";

async function AccountsPageContent() {
  await connection();
  const user = await requireCurrentUser();
  const [accounts, profile] = await Promise.all([
    getAccounts(user.id, true),
    getUserProfile(user.id),
  ]);

  return (
    <AccountsView
      accounts={accounts}
      defaultCurrency={profile?.defaultCurrency ?? "IDR"}
    />
  );
}

export default function AccountsPage() {
  return (
    <Suspense fallback={<AccountsPageSkeleton />}>
      <AccountsPageContent />
    </Suspense>
  );
}
