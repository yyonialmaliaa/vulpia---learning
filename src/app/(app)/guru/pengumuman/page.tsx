import type { Metadata } from "next";
import { AnnouncementsPage } from "@/components/pages/announcements-page";
import { requireRole } from "@/lib/auth/dal";

export const metadata: Metadata = { title: "Pengumuman" };

export default async function Page({ searchParams }: PageProps<"/guru/pengumuman">) {
  const user = await requireRole("GURU");
  return <AnnouncementsPage role="GURU" user={user} query={await searchParams} />;
}
