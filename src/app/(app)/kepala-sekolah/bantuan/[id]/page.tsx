import type { Metadata } from "next";
import { HelpTicketPage } from "@/components/pages/help-pages";
import { requireRole } from "@/lib/auth/dal";

export const metadata: Metadata = { title: "Laporan kendala" };

export default async function Page({ params, searchParams }: PageProps<"/kepala-sekolah/bantuan/[id]">) {
  const user = await requireRole("KEPALA_SEKOLAH");
  const { id } = await params;
  const { disimpan } = await searchParams;
  return <HelpTicketPage role="KEPALA_SEKOLAH" user={user} ticketId={id} notice={typeof disimpan === "string" ? disimpan : undefined} />;
}
