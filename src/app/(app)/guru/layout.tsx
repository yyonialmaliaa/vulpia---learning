import { AppShell } from "@/components/shell/app-shell";
import { requireRole } from "@/lib/auth/dal";

export default async function GuruLayout({ children }: LayoutProps<"/guru">) {
  const user = await requireRole("GURU");
  return (
    <AppShell user={user} role="GURU">
      {children}
    </AppShell>
  );
}
