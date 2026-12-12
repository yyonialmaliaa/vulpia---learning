import { ArrowRight, Check, CircleCheck } from "lucide-react";
import { Foxy } from "@/components/brand/foxy";
import { ButtonLink } from "@/components/ui/button";
import { Meter } from "@/components/ui/meter";

const PROMISES = ["Akun dibuat oleh sekolah", "Nyaman dibuka di HP", "Data tiap tahun ajaran tersimpan rapi"];

export function Hero() {
  return (
    <section className="relative overflow-hidden">
      <div className="relative mx-auto grid max-w-7xl items-center gap-12 px-4 pt-10 pb-20 sm:px-6 lg:grid-cols-[1.05fr_1fr] lg:pt-16 lg:pb-28">
        <div className="motion-safe:animate-fade-up">
          <p className="font-display text-sm font-bold text-primary-600">Learning management system</p>
          <h1 className="mt-3 font-display text-[2.6rem] leading-[1.05] font-extrabold tracking-tight text-ink sm:text-6xl lg:text-[4.25rem]">
            Belajar lebih seru, <mark className="rounded-2xl bg-secondary-300 px-2 text-ink">sekolah</mark> lebih teratur.
          </h1>
          <p className="mt-6 max-w-xl text-lg leading-relaxed text-ink-soft">
            Vulpia Learning menyatukan materi, tugas, ujian, jadwal, dan nilai dalam satu aplikasi. Siswa tahu apa yang harus
            dikerjakan, guru punya lebih banyak waktu untuk mengajar, dan sekolah bisa memantau semuanya dengan jelas.
          </p>
          <div className="mt-8 flex flex-col gap-3 sm:flex-row">
            <ButtonLink href="/login" size="lg">
              Masuk ke Vulpia
              <ArrowRight aria-hidden />
            </ButtonLink>
            <ButtonLink href="#fitur" size="lg" variant="outline">
              Lihat fitur
            </ButtonLink>
          </div>
          <ul className="mt-8 flex flex-wrap gap-x-6 gap-y-2">
            {PROMISES.map((text) => (
              <li key={text} className="flex items-center gap-2 text-sm font-medium text-ink-soft">
                <span className="grid size-5 place-items-center rounded-full bg-secondary-200 text-secondary-800">
                  <Check className="size-3" aria-hidden />
                </span>
                {text}
              </li>
            ))}
          </ul>
        </div>

        <HeroVisual />
      </div>
    </section>
  );
}

function HeroVisual() {
  return (
    <div className="relative mx-auto aspect-square w-full max-w-[520px]" aria-hidden>
      <div className="absolute inset-[7%] rounded-full bg-secondary-300" />

      <Foxy
        className="absolute bottom-[7%] left-1/2 w-[68%] -translate-x-1/2 drop-shadow-xl motion-safe:animate-float-slow"
        sizes="(min-width: 1024px) 360px, 70vw"
        eager
        alt=""
      />

      <div className="absolute top-[3%] right-[4%] rounded-3xl rounded-br-md bg-primary-500 px-4 py-2.5 font-display text-sm font-bold text-white shadow-pop">
        Hai, aku Foxy!
      </div>

      <div className="absolute top-[22%] left-0 flex w-52 items-center gap-3 rounded-3xl bg-white p-3.5 shadow-pop">
        <span className="grid size-10 place-items-center rounded-2xl bg-secondary-200 text-secondary-800">
          <CircleCheck className="size-5" />
        </span>
        <div>
          <p className="font-display text-sm font-bold text-ink">Tugas terkumpul</p>
          <p className="text-xs text-ink-muted">Halaman Profil HTML</p>
        </div>
      </div>

      <div className="absolute right-0 bottom-[16%] w-44 rounded-3xl bg-white p-4 shadow-pop">
        <p className="text-xs font-semibold text-ink-muted">Materi selesai</p>
        <p className="mt-1 font-display text-2xl font-extrabold text-ink">72%</p>
        <Meter value={72} label="Materi selesai" className="mt-2" />
      </div>
    </div>
  );
}
