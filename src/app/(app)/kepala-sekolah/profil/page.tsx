import type { Metadata } from "next";
import { ProfilePage } from "@/components/pages/profile-page";
import { requireRole } from "@/lib/auth/dal";

export const metadata: Metadata = { title: "Profil" };

export default async function Page() {
  const user = await requireRole("KEPALA_SEKOLAH");
  return <ProfilePage user={user} />;
}
