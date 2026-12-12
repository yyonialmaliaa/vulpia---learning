import {
  ArrowUpRight,
  BellRing,
  BookOpen,
  CalendarCheck,
  CircleCheck,
  ClipboardList,
  Code2,
  Database,
  FileText,
  Link2,
  Megaphone,
  PenLine,
  Sigma,
  TrendingUp,
} from "lucide-react";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

function FeatureCard({
  title,
  description,
  icon,
  iconTone,
  className,
  children,
}: {
  title: string;
  description: string;
  icon: ReactNode;
  iconTone: string;
  className?: string;
  children?: ReactNode;
}) {
  return (
    <article className={cn("flex flex-col rounded-3xl bg-white p-6 shadow-card sm:p-7", className)}>
      <span className={cn("grid size-12 place-items-center rounded-2xl", iconTone)}>{icon}</span>
      <h3 className="mt-5 font-display text-xl font-extrabold tracking-tight">{title}</h3>
      <p className="mt-2 max-w-md text-[15px] leading-relaxed text-ink-soft">{description}</p>
      {children && <div className="mt-6 flex-1" aria-hidden>{children}</div>}
    </article>
  );
}

export function Features() {
  return (
    <section id="fitur" className="scroll-mt-24 px-4 py-20 sm:px-6">
      <div className="mx-auto max-w-7xl">
        <div className="mx-auto max-w-2xl text-center">
          <p className="font-display text-sm font-bold text-primary-600">Fitur utama</p>
          <h2 className="mt-2 font-display text-3xl font-extrabold tracking-tight sm:text-5xl">
            Semua kebutuhan kelas, dalam satu tempat
          </h2>
          <p className="mt-4 text-lg text-ink-soft">
            Dari kelas pertama di awal semester sampai rapor di akhir semester, semuanya tercatat rapi.
          </p>
        </div>

        <div className="mt-12 grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          <FeatureCard
            className="lg:col-span-2"
            iconTone="bg-secondary-300 text-secondary-950"
            icon={<BookOpen className="size-6" />}
            title="Kelas sesuai penugasan resmi"
            description="Kelas dibentuk dari tahun ajaran, rombel, dan mata pelajaran, lengkap dengan guru pengampunya. Siswa langsung masuk ke kelas yang benar."
          >
            <div className="flex gap-3 overflow-hidden">
              {[
                { name: "Pemrograman Web", cls: "XI PPLG 2", icon: Code2, tile: "bg-periwinkle-100 text-periwinkle-600" },
                { name: "Basis Data", cls: "XII PPLG 1", icon: Database, tile: "bg-secondary-200 text-secondary-800" },
                { name: "Matematika", cls: "X PPLG 1", icon: Sigma, tile: "bg-primary-100 text-primary-700" },
              ].map((course) => (
                <div key={course.name} className="w-48 shrink-0 rounded-3xl bg-canvas p-4">
                  <span className={cn("grid size-10 place-items-center rounded-2xl", course.tile)}>
                    <course.icon className="size-5" />
                  </span>
                  <p className="mt-5 font-display leading-tight font-bold">{course.name}</p>
                  <p className="text-xs text-ink-muted">{course.cls}</p>
                  <div className="mt-3 flex justify-end">
                    <span className="grid size-8 place-items-center rounded-full bg-ink text-white">
                      <ArrowUpRight className="size-4" />
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </FeatureCard>

          <FeatureCard
            iconTone="bg-periwinkle-100 text-periwinkle-600"
            icon={<FileText className="size-6" />}
            title="Materi per bab"
            description="PDF, slide, video, dan tautan dikelompokkan per bab atau pertemuan. Siswa bisa menandai selesai dan lanjut dari materi terakhir."
          >
            <ul className="space-y-2">
              {[
                ["HTML Semantik", true],
                ["CSS Flexbox dan Grid", true],
                ["Dasar JavaScript", false],
              ].map(([title, done]) => (
                <li key={String(title)} className="flex items-center gap-3 rounded-2xl bg-canvas px-3 py-2.5 text-sm font-medium">
                  {done ? (
                    <CircleCheck className="size-5 text-secondary-600" />
                  ) : (
                    <span className="size-5 rounded-full border-2 border-slate-300" />
                  )}
                  {title}
                </li>
              ))}
            </ul>
          </FeatureCard>

          <FeatureCard
            iconTone="bg-peach-100 text-tertiary-800"
            icon={<ClipboardList className="size-6" />}
            title="Tugas dengan status jelas"
            description="Belum dikerjakan, terkumpul, terlambat, atau sudah dinilai. Komentar guru dan riwayat revisi tersimpan."
          >
            <div className="flex flex-wrap gap-2">
              <span className="rounded-md bg-canvas px-2 py-0.5 text-xs font-medium text-ink-soft">Belum dikerjakan</span>
              <span className="rounded-md bg-periwinkle-100 px-2 py-0.5 text-xs font-medium text-periwinkle-700">Terkumpul</span>
              <span className="rounded-md bg-red-50 px-2 py-0.5 text-xs font-medium text-red-600">Terlambat</span>
              <span className="rounded-md bg-secondary-200 px-2 py-0.5 text-xs font-medium text-secondary-900">Dinilai 88</span>
            </div>
          </FeatureCard>

          <FeatureCard
            iconTone="bg-primary-100 text-primary-700"
            icon={<PenLine className="size-6" />}
            title="Kuis dan ujian online"
            description="Pilihan ganda, benar-salah, dan esai dari bank soal per mapel. Soal objektif dinilai otomatis, esai dikoreksi guru."
          >
            <div className="rounded-3xl bg-canvas p-4">
              <p className="text-sm font-semibold">Tag HTML untuk membuat tautan adalah...</p>
              <div className="mt-3 grid grid-cols-2 gap-2 text-sm">
                {["<link>", "<a>", "<href>", "<nav>"].map((option) => (
                  <span
                    key={option}
                    className={cn("rounded-xl px-3 py-2 font-mono", option === "<a>" ? "bg-primary-500 text-white" : "bg-white text-ink-soft")}
                  >
                    {option}
                  </span>
                ))}
              </div>
            </div>
          </FeatureCard>

          <FeatureCard
            iconTone="bg-secondary-300 text-secondary-950"
            icon={<TrendingUp className="size-6" />}
            title="Nilai dan progres"
            description="Nilai tugas, kuis, dan ujian terkumpul otomatis. Guru dan siswa bisa melihat perkembangan dari waktu ke waktu."
          >
            <div className="flex h-24 items-end gap-2 rounded-3xl bg-canvas p-3">
              {[62, 74, 70, 82, 88, 92].map((h, i) => (
                <span key={i} className="flex-1 rounded-t-md bg-primary-400" style={{ height: `${h}%` }} />
              ))}
            </div>
          </FeatureCard>

          <FeatureCard
            className="lg:col-span-2"
            iconTone="bg-periwinkle-100 text-periwinkle-600"
            icon={<CalendarCheck className="size-6" />}
            title="Jadwal dan keaktifan"
            description="Jadwal pelajaran, ujian, dan agenda sekolah dalam satu kalender. Keaktifan siswa terbaca dari tugas dan kuis yang dikerjakan tepat waktu."
          >
            <div className="grid gap-2 sm:grid-cols-3">
              {[
                ["07.00", "Pemrograman Web", "Lab RPL", "bg-periwinkle-400"],
                ["08.30", "Matematika", "R. 201", "bg-primary-500"],
                ["10.15", "Bahasa Inggris", "R. 201", "bg-tertiary-700"],
              ].map(([time, subject, room, bar]) => (
                <div key={time} className="relative overflow-hidden rounded-3xl bg-canvas p-4 pl-5">
                  <span className={cn("absolute inset-y-0 left-0 w-1", bar)} />
                  <p className="font-display text-sm font-bold text-ink-soft">{time}</p>
                  <p className="mt-1 font-display font-bold">{subject}</p>
                  <p className="text-xs text-ink-muted">{room}</p>
                </div>
              ))}
            </div>
          </FeatureCard>

          <FeatureCard
            iconTone="bg-peach-100 text-tertiary-800"
            icon={<Megaphone className="size-6" />}
            title="Pengumuman dan notifikasi"
            description="Info sekolah, tugas baru, tenggat, dan nilai yang terbit langsung sampai ke orang yang tepat."
          >
            <div className="space-y-2">
              {[
                { icon: BellRing, text: "Tenggat besok: Layout Galeri", tone: "bg-red-50 text-red-600" },
                { icon: Link2, text: "Materi baru: Dasar JavaScript", tone: "bg-periwinkle-100 text-periwinkle-600" },
              ].map((item) => (
                <div key={item.text} className="flex items-center gap-3 rounded-2xl bg-canvas px-3 py-2.5 text-sm font-medium">
                  <span className={cn("grid size-8 place-items-center rounded-xl", item.tone)}>
                    <item.icon className="size-4" />
                  </span>
                  {item.text}
                </div>
              ))}
            </div>
          </FeatureCard>
        </div>
      </div>
    </section>
  );
}
