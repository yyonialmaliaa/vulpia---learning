import type { Metadata } from "next";
import { NotificationsPage } from "@/components/pages/notifications-page";
import { requireRole } from "@/lib/auth/dal";

export const metadata: Metadata = { title: "Notifikasi" };

export default async function Page() {
  const user = await requireRole("KEPALA_SEKOLAH");
  return <NotificationsPage user={user} />;
}
