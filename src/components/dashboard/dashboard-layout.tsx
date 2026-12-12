import type { ReactNode } from "react";

/** Baris pembuka semua dashboard: kartu sorotan di kiri, empat angka ringkas di kanan */
export function HeroRow({ spotlight, stats }: { spotlight: ReactNode; stats: ReactNode }) {
  return (
    <div className="grid grid-cols-1 gap-4 xl:grid-cols-12 xl:gap-6">
      <div className="min-w-0 xl:col-span-7">{spotlight}</div>
      <div className="@container min-w-0 xl:col-span-5">
        <div className="grid h-full grid-cols-2 gap-3 sm:gap-4 @3xl:grid-cols-4">{stats}</div>
      </div>
    </div>
  );
}

/** Kolom utama untuk hal yang dikerjakan, kolom samping untuk jadwal dan info pendukung */
export function DashboardColumns({ main, side }: { main: ReactNode; side: ReactNode }) {
  return (
    <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
      <div className="min-w-0 space-y-6 xl:col-span-7">{main}</div>
      <div className="min-w-0 space-y-6 xl:col-span-5">{side}</div>
    </div>
  );
}
