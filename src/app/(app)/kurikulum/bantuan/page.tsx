import type { Metadata } from "next";
import { HelpPage } from "@/components/pages/help-pages";
import { requireRole } from "@/lib/auth/dal";

export const metadata: Metadata = { title: "Bantuan" };

export default async function Page() {
  const user = await requireRole("KURIKULUM");
  return <HelpPage role="KURIKULUM" user={user} />;
}
