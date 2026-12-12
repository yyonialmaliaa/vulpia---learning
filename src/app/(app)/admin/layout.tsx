import { AppShell } from "@/components/shell/app-shell";
import { requireRole } from "@/lib/auth/dal";

export default async function AdminLayout({ children }: LayoutProps<"/admin">) {
  const user = await requireRole("ADMIN");
  return (
    <AppShell user={user} role="ADMIN">
      {children}
    </AppShell>
  );
}
