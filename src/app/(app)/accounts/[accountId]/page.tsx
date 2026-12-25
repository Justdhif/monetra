import { Suspense } from "react";
import { z } from "zod";
import { connection } from "next/server";
import { notFound } from "next/navigation";
import { AccountsView } from "@/components/views/accounts/accounts-view";
import { AccountDetailPageSkeleton } from "@/components/custom-ui/skeletons/accounts/account-detail-page-skeleton";
import { requireCurrentUser } from "@/infrastructure/auth/require-current-user";
import {
  getAccountDetailData,
  getAccounts,
  getUserProfile,
} from "@/infrastructure/database/repositories/finance-repository";

async function AccountDetailPageContent({
  params,
}: {
  params: Promise<{ accountId: string }>;
}) {
  await connection();
  const { accountId } = await params;
  const parsedAccountId = z.uuid().safeParse(accountId);
  if (!parsedAccountId.success) notFound();

  const user = await requireCurrentUser();
  const [accounts, profile, selectedAccount] = await Promise.all([
    getAccounts(user.id, true),
    getUserProfile(user.id),
    getAccountDetailData(user.id, parsedAccountId.data),
  ]);

  if (!selectedAccount) notFound();

  return (
    <AccountsView
      accounts={accounts}
      defaultCurrency={profile?.defaultCurrency ?? "IDR"}
      selectedAccount={selectedAccount}
    />
  );
}

export default function AccountDetailPage({
  params,
}: {
  params: Promise<{ accountId: string }>;
}) {
  return (
    <Suspense fallback={<AccountDetailPageSkeleton />}>
      <AccountDetailPageContent params={params} />
    </Suspense>
  );
}
