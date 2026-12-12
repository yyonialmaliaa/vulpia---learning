import { ArrowLeft } from "lucide-react";
import { Foxy } from "@/components/brand/foxy";
import { Logo } from "@/components/brand/logo";
import { ButtonLink } from "@/components/ui/button";

export default function NotFound() {
  return (
    <main className="flex min-h-dvh flex-col items-center justify-center px-4 py-10 text-center">
      <Logo className="mb-8" />
      <Foxy variant="thinking" className="h-48 w-auto" sizes="180px" alt="" />
      <p className="mt-6 font-display text-sm font-bold text-primary-600">404</p>
      <h1 className="mt-1 font-display text-2xl font-extrabold sm:text-3xl">Halaman ini tidak ditemukan</h1>
      <p className="mt-2 max-w-md text-ink-soft">Foxy sudah mencari ke mana-mana, tapi alamat ini tidak ada. Mungkin tautannya salah ketik.</p>
      <ButtonLink href="/dashboard" variant="inverted" className="mt-6">
        <ArrowLeft aria-hidden />
        Kembali ke dashboard
      </ButtonLink>
    </main>
  );
}
