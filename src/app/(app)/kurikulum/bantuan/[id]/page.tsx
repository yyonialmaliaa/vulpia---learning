import type { Metadata } from "next";
import { HelpTicketPage } from "@/components/pages/help-pages";
import { requireRole } from "@/lib/auth/dal";

export const metadata: Metadata = { title: "Laporan kendala" };

export default async function Page({ params, searchParams }: PageProps<"/kurikulum/bantuan/[id]">) {
  const user = await requireRole("KURIKULUM");
  const { id } = await params;
  const { disimpan } = await searchParams;
  return <HelpTicketPage role="KURIKULUM" user={user} ticketId={id} notice={typeof disimpan === "string" ? disimpan : undefined} />;
}
