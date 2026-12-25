import { connection } from "next/server";
import { AccountsView } from "@/components/views/accounts/accounts-view";
import { requireCurrentUser } from "@/infrastructure/auth/require-current-user";
import {
  getAccounts,
  getUserProfile,
} from "@/infrastructure/database/repositories/finance-repository";

export default async function AccountsPage() {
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
