import type { Metadata } from "next";
import { AnnouncementsPage } from "@/components/pages/announcements-page";
import { requireRole } from "@/lib/auth/dal";

export const metadata: Metadata = { title: "Pengumuman" };

export default async function Page({ searchParams }: PageProps<"/siswa/pengumuman">) {
  const user = await requireRole("SISWA");
  return <AnnouncementsPage role="SISWA" user={user} query={await searchParams} />;
}
