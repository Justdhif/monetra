import { connection } from "next/server";
import { requireCurrentUser } from "@/infrastructure/auth/require-current-user";
import { getBackupData } from "@/infrastructure/database/repositories/finance-repository";

export async function GET() {
  await connection();
  const user = await requireCurrentUser();
  const backup = await getBackupData(user.id);
  const dateStamp = new Date().toISOString().slice(0, 10);

  return new Response(JSON.stringify(backup, null, 2), {
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Content-Disposition": `attachment; filename="monetra-backup-${dateStamp}.json"`,
      "Cache-Control": "private, no-store",
    },
  });
}
