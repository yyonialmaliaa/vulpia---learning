import { AppShell } from "@/components/shell/app-shell";
import { requireRole } from "@/lib/auth/dal";

export default async function KurikulumLayout({ children }: LayoutProps<"/kurikulum">) {
  const user = await requireRole("KURIKULUM");
  return (
    <AppShell user={user} role="KURIKULUM">
      {children}
    </AppShell>
  );
}
