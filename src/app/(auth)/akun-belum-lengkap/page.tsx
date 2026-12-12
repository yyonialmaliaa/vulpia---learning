import { LogOut } from "lucide-react";
import type { Metadata } from "next";
import { Foxy } from "@/components/brand/foxy";
import { Logo } from "@/components/brand/logo";
import { Button } from "@/components/ui/button";
import { logout } from "@/lib/auth/actions";
import { requireUser } from "@/lib/auth/dal";

export const metadata: Metadata = { title: "Akun belum lengkap" };

export default async function IncompleteAccountPage() {
  await requireUser({ allowPasswordChange: true });

  return (
    <main className="flex min-h-dvh flex-col items-center justify-center px-4 py-10 text-center">
      <Logo className="mb-8" />
      <Foxy variant="thinking" className="h-44 w-auto" sizes="180px" />
      <h1 className="mt-6 font-display text-2xl font-extrabold">Data akunmu belum lengkap</h1>
      <p className="mt-2 max-w-md text-ink-soft">
        Akun ini belum terhubung ke data siswa atau guru, jadi halamannya belum bisa dibuka. Hubungi admin sekolah supaya
        datanya dilengkapi.
      </p>
      <form action={logout} className="mt-6">
        <Button type="submit" variant="inverted">
          <LogOut aria-hidden />
          Keluar
        </Button>
      </form>
    </main>
  );
}
