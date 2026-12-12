import type { Metadata } from "next";
import { HelpTicketPage } from "@/components/pages/help-pages";
import { requireRole } from "@/lib/auth/dal";

export const metadata: Metadata = { title: "Laporan kendala" };

export default async function Page({ params, searchParams }: PageProps<"/guru/bantuan/[id]">) {
  const user = await requireRole("GURU");
  const { id } = await params;
  const { disimpan } = await searchParams;
  return <HelpTicketPage role="GURU" user={user} ticketId={id} notice={typeof disimpan === "string" ? disimpan : undefined} />;
}
