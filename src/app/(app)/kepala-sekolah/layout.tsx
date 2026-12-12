import { AppShell } from "@/components/shell/app-shell";
import { requireRole } from "@/lib/auth/dal";

export default async function KepalaSekolahLayout({ children }: LayoutProps<"/kepala-sekolah">) {
  const user = await requireRole("KEPALA_SEKOLAH");
  return (
    <AppShell user={user} role="KEPALA_SEKOLAH">
      {children}
    </AppShell>
  );
}
