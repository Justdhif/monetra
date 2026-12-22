import { connection } from "next/server";
import { ProfileView } from "@/components/views/profile/profile-view";
import { requireCurrentUser } from "@/infrastructure/auth/require-current-user";
import {
  getCategoriesIncludingArchived,
  getUserProfile,
} from "@/infrastructure/database/repositories/finance-repository";

export default async function ProfilePage() {
  await connection();
  const user = await requireCurrentUser();
  const [categories, profile] = await Promise.all([
    getCategoriesIncludingArchived(user.id),
    getUserProfile(user.id),
  ]);

  return <ProfileView categories={categories} profile={profile} />;
}
