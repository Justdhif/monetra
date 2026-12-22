import { connection } from "next/server";
import { ProfileView } from "@/components/views/profile/profile-view";
import { getWhatsAppEnv } from "@/config/env";
import { requireCurrentUser } from "@/infrastructure/auth/require-current-user";
import {
  getCategoriesIncludingArchived,
  getUserProfile,
} from "@/infrastructure/database/repositories/finance-repository";
import { getWhatsAppConnection } from "@/infrastructure/database/repositories/whatsapp-repository";

export default async function ProfilePage() {
  await connection();
  const user = await requireCurrentUser();
  const [categories, profile, whatsappConnection] = await Promise.all([
    getCategoriesIncludingArchived(user.id),
    getUserProfile(user.id),
    getWhatsAppConnection(user.id),
  ]);

  return (
    <ProfileView
      categories={categories}
      profile={profile}
      whatsappConfigured={getWhatsAppEnv().configured}
      whatsappConnection={
        whatsappConnection
          ? { waIdSuffix: whatsappConnection.waId.slice(-4) }
          : null
      }
    />
  );
}
