import { redirect } from "next/navigation";
import { preferredRole, requireUser } from "@/lib/auth/dal";
import { roleHome } from "@/lib/auth/roles";

export default async function DashboardRedirect() {
  const user = await requireUser();
  const role = await preferredRole(user);
  if (!role) redirect("/akun-belum-lengkap");
  redirect(roleHome(role));
}
