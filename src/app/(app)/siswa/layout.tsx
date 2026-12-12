import { AppShell } from "@/components/shell/app-shell";
import { requireRole } from "@/lib/auth/dal";

export default async function SiswaLayout({ children }: LayoutProps<"/siswa">) {
  const user = await requireRole("SISWA");
  return (
    <AppShell user={user} role="SISWA">
      {children}
    </AppShell>
  );
}
