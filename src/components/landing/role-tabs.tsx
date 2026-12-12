"use client";

import { Check, ClipboardList, GraduationCap, Layers, School, ShieldCheck, type LucideIcon } from "lucide-react";
import { useId, useRef, useState, type KeyboardEvent } from "react";
import { cn } from "@/lib/utils";

type RoleInfo = {
  key: string;
  label: string;
  tagline: string;
  icon: LucideIcon;
  description: string;
  points: string[];
  preview: [string, string][];
  tone: { chip: string; icon: string };
};

const ROLES: RoleInfo[] = [
  {
    key: "siswa",
    label: "Siswa",
    tagline: "Belajar mandiri, tahu apa yang harus dikerjakan",
    icon: GraduationCap,
    description: "Semua materi, tugas, dan jadwal ada di satu tempat. Siswa hanya melihat data miliknya sendiri.",
    points: [
      "Lanjutkan materi dari terakhir dibuka",
      "Kumpulkan tugas dan lihat statusnya",
      "Kerjakan kuis dan ujian sesuai jadwal",
      "Lihat nilai, umpan balik, dan keaktifan pribadi",
    ],
    preview: [
      ["Tugas mendatang", "3 tugas"],
      ["Materi selesai", "72%"],
    ],
    tone: { chip: "bg-secondary-200 text-secondary-900", icon: "bg-secondary-500 text-white" },
  },
  {
    key: "guru",
    label: "Guru",
    tagline: "Fokus mengajar, administrasi jadi ringan",
    icon: ClipboardList,
    description: "Guru mengelola kelas sesuai penugasan resmi, dari materi sampai penilaian.",
    points: [
      "Unggah materi per bab atau pertemuan",
      "Buat tugas, kuis, dan ujian dengan bank soal",
      "Koreksi, beri nilai, dan tulis umpan balik",
      "Pantau progres dan keaktifan siswa",
    ],
    preview: [
      ["Kelas diampu", "6 kelas"],
      ["Perlu dinilai", "24 tugas"],
    ],
    tone: { chip: "bg-primary-100 text-primary-700", icon: "bg-primary-500 text-white" },
  },
  {
    key: "kurikulum",
    label: "Kurikulum",
    tagline: "Struktur akademik tertata dari awal semester",
    icon: Layers,
    description: "Waka kurikulum mengatur mapel, penugasan guru, jadwal, dan memantau keterlaksanaan pembelajaran.",
    points: [
      "Atur struktur kurikulum dan mata pelajaran",
      "Tetapkan guru pengampu tiap rombel",
      "Susun jadwal pelajaran dan ujian tanpa bentrok",
      "Pantau modul ajar, ketuntasan, dan beri catatan evaluasi",
    ],
    preview: [
      ["Modul ajar terkumpul", "39 dari 48"],
      ["Ketuntasan", "84%"],
    ],
    tone: { chip: "bg-peach-100 text-tertiary-800", icon: "bg-tertiary-700 text-white" },
  },
  {
    key: "kepsek",
    label: "Kepala Sekolah",
    tagline: "Gambaran sekolah dalam sekali lihat",
    icon: School,
    description: "Kepala sekolah memantau kondisi akademik tanpa harus mengubah data harian.",
    points: [
      "Dashboard statistik sekolah",
      "Tren keaktifan dan rekap nilai per kelas",
      "Aktivitas mengajar guru",
      "Persetujuan laporan akademik",
    ],
    preview: [
      ["Keaktifan siswa", "88%"],
      ["Kelas aktif", "36 rombel"],
    ],
    tone: { chip: "bg-periwinkle-100 text-periwinkle-600", icon: "bg-periwinkle-500 text-white" },
  },
  {
    key: "admin",
    label: "Admin",
    tagline: "Akun, data, dan sistem tetap terjaga",
    icon: ShieldCheck,
    description: "Admin menjaga akun, data induk, dan operasional teknis. Admin tidak otomatis bisa mengubah nilai.",
    points: [
      "Kelola akun, role, dan reset password",
      "Data siswa, guru, rombel, dan tahun ajaran",
      "Audit log dan riwayat login",
      "Backup, ekspor, dan laporan kendala",
    ],
    preview: [
      ["Pengguna aktif", "1.240"],
      ["Perlu ditangani", "4 akun"],
    ],
    tone: { chip: "bg-tertiary-100 text-tertiary-800", icon: "bg-tertiary-500 text-white" },
  },
];

export function RoleTabs() {
  const [active, setActive] = useState(0);
  const tabsRef = useRef<(HTMLButtonElement | null)[]>([]);
  const baseId = useId();
  const role = ROLES[active];

  const onKeyDown = (event: KeyboardEvent) => {
    const delta = event.key === "ArrowRight" || event.key === "ArrowDown" ? 1 : event.key === "ArrowLeft" || event.key === "ArrowUp" ? -1 : 0;
    if (!delta) return;
    event.preventDefault();
    const next = (active + delta + ROLES.length) % ROLES.length;
    setActive(next);
    tabsRef.current[next]?.focus();
  };

  return (
    <div className="grid gap-6 lg:grid-cols-[280px_1fr]">
      <div
        role="tablist"
        aria-label="Peran pengguna"
        onKeyDown={onKeyDown}
        className="flex flex-wrap gap-2 lg:flex-col lg:flex-nowrap"
      >
        {ROLES.map((r, i) => {
          const Icon = r.icon;
          const selected = i === active;
          return (
            <button
              key={r.key}
              ref={(el) => {
                tabsRef.current[i] = el;
              }}
              id={`${baseId}-tab-${r.key}`}
              role="tab"
              type="button"
              aria-selected={selected}
              aria-controls={`${baseId}-panel`}
              tabIndex={selected ? 0 : -1}
              onClick={() => setActive(i)}
              className={cn(
                "flex shrink-0 items-center gap-3 rounded-3xl px-4 py-3 text-left transition lg:py-4",
                selected ? "bg-ink text-white shadow-pop" : "bg-white text-ink shadow-card hover:bg-primary-50",
              )}
            >
              <span className={cn("grid size-10 place-items-center rounded-2xl", selected ? "bg-white/15" : r.tone.chip)}>
                <Icon className="size-5" aria-hidden />
              </span>
              <span>
                <span className="block font-display font-bold">{r.label}</span>
                <span className={cn("hidden text-xs lg:block", selected ? "text-white/70" : "text-ink-muted")}>{r.tagline}</span>
              </span>
            </button>
          );
        })}
      </div>

      <div
        id={`${baseId}-panel`}
        role="tabpanel"
        aria-labelledby={`${baseId}-tab-${role.key}`}
        className="rounded-3xl bg-white p-6 shadow-card sm:p-8"
      >
        <div className="grid gap-8 md:grid-cols-[1.2fr_1fr]">
          <div>
            <p className="font-display text-sm font-semibold text-ink-muted">{role.label}</p>
            <h3 className="mt-1 font-display text-2xl font-extrabold tracking-tight sm:text-3xl">{role.tagline}</h3>
            <p className="mt-3 text-ink-soft">{role.description}</p>
            <ul className="mt-5 space-y-2.5">
              {role.points.map((point) => (
                <li key={point} className="flex items-start gap-3">
                  <span className={cn("mt-0.5 grid size-6 shrink-0 place-items-center rounded-full", role.tone.icon)}>
                    <Check className="size-3.5" aria-hidden />
                  </span>
                  <span className="font-medium">{point}</span>
                </li>
              ))}
            </ul>
          </div>
          <div className="self-end">
            <p className="mb-2 text-xs font-semibold text-ink-muted">Contoh tampilan dashboard</p>
            <div className="grid gap-3">
              {role.preview.map(([label, value]) => (
                <div key={label} className="rounded-3xl bg-canvas p-4">
                  <p className="text-sm text-ink-muted">{label}</p>
                  <p className="mt-1 font-display text-3xl font-extrabold tracking-tight">{value}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
