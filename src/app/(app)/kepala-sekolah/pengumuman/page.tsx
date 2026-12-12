import type { Metadata } from "next";
import { AnnouncementsPage } from "@/components/pages/announcements-page";
import { requireRole } from "@/lib/auth/dal";

export const metadata: Metadata = { title: "Pengumuman" };

export default async function Page({ searchParams }: PageProps<"/kepala-sekolah/pengumuman">) {
  const user = await requireRole("KEPALA_SEKOLAH");
  return <AnnouncementsPage role="KEPALA_SEKOLAH" user={user} query={await searchParams} />;
}
