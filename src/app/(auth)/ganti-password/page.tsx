import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Foxy } from "@/components/brand/foxy";
import { Logo } from "@/components/brand/logo";
import { ChangePasswordForm } from "@/components/forms/change-password-form";
import { requireUser } from "@/lib/auth/dal";
import { firstName } from "@/lib/utils";

export const metadata: Metadata = { title: "Buat password baru" };

export default async function ForcePasswordChangePage() {
  const user = await requireUser({ allowPasswordChange: true });
  if (!user.mustChangePassword) redirect("/dashboard");

  return (
    <main className="flex min-h-dvh flex-col items-center px-4 py-8">
      <Logo className="mb-10" />
      <div className="relative w-full max-w-md pt-20">
        <Foxy variant="face" alt="" sizes="160px" className="absolute top-0 left-1/2 w-36 -translate-x-1/2" />
        <div className="relative rounded-3xl bg-white p-6 shadow-pop sm:p-8">
          <h1 className="font-display text-2xl font-extrabold tracking-tight">Halo, {firstName(user.name)}!</h1>
          <p className="mt-1 mb-6 text-sm text-ink-soft">
            Akunmu masih memakai password dari sekolah. Buat password baru dulu supaya akunmu aman, ya.
          </p>
          <ChangePasswordForm submitLabel="Simpan dan lanjutkan" />
        </div>
      </div>
    </main>
  );
}
