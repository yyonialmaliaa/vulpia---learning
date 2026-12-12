import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Foxy } from "@/components/brand/foxy";
import { Logo } from "@/components/brand/logo";
import { Alert } from "@/components/ui/alert";
import { getCurrentUser } from "@/lib/auth/dal";
import { LoginForm } from "./login-form";

export const metadata: Metadata = { title: "Masuk" };

const NOTICES: Record<string, { kind: "info" | "success"; text: string }> = {
  "sesi=berakhir": { kind: "info", text: "Sesi kamu sudah berakhir. Silakan masuk lagi." },
  "keluar=1": { kind: "success", text: "Kamu sudah keluar. Sampai jumpa lagi!" },
  "password=diganti": { kind: "success", text: "Password berhasil diganti. Silakan masuk dengan password baru." },
};

export default async function LoginPage({ searchParams }: PageProps<"/login">) {
  if (await getCurrentUser()) redirect("/dashboard");

  const params = await searchParams;
  const notice = Object.entries(NOTICES).find(([key]) => {
    const [name, value] = key.split("=");
    return params[name] === value;
  })?.[1];
  const callbackUrl = typeof params.callbackUrl === "string" ? params.callbackUrl : undefined;

  return (
    <main className="grid min-h-dvh lg:grid-cols-[1.05fr_1fr]">
      <section className="relative overflow-hidden bg-secondary-300 px-6 pt-6 pb-40 text-secondary-950 lg:flex lg:flex-col lg:p-10">
        <div className="relative">
          <Logo />
        </div>

        <div className="relative mt-8 max-w-md lg:mt-16">
          <h1 className="font-display text-3xl leading-tight font-extrabold sm:text-4xl lg:text-5xl">Siap belajar hari ini?</h1>
          <p className="mt-3 text-secondary-950/75 lg:text-lg">
            Masuk untuk melihat tugas, materi, jadwal, dan nilai terbarumu di Vulpia Learning.
          </p>
        </div>

        <div className="relative mt-auto hidden justify-center pt-10 lg:flex">
          <Foxy variant="backpack" className="h-80 w-auto xl:h-96" sizes="340px" eager />
        </div>
      </section>

      <section className="relative -mt-16 flex justify-center px-4 pb-10 lg:mt-0 lg:items-center lg:px-10">
        <div className="relative w-full max-w-md">
          <Foxy variant="face" alt="" sizes="160px" eager className="absolute -top-[5.25rem] right-6 w-36 lg:hidden" />
          <div className="relative rounded-3xl bg-white p-6 shadow-pop sm:p-8">
            <h2 className="font-display text-2xl font-extrabold tracking-tight">Masuk ke akunmu</h2>
            <p className="mt-1 mb-6 text-sm text-ink-soft">Pakai username dan password dari admin sekolah.</p>
            {notice && (
              <Alert kind={notice.kind} className="mb-4">
                {notice.text}
              </Alert>
            )}
            <LoginForm callbackUrl={callbackUrl} />
          </div>
        </div>
      </section>
    </main>
  );
}
