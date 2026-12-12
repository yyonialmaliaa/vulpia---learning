import { EmptyState } from "@/components/ui/empty-state";

const COLUMN: Record<string, { label: string; percent?: boolean }> = {
  kelas: { label: "Rombel" },
  mapel: { label: "Mapel" },
  guru: { label: "Guru" },
  rataRata: { label: "Rata-rata" },
  ketuntasan: { label: "Ketuntasan", percent: true },
  keaktifan: { label: "Keaktifan", percent: true },
  terlambat: { label: "Terlambat" },
  terlewat: { label: "Tidak dikumpulkan" },
  materi: { label: "Materi" },
  tugas: { label: "Tugas" },
  kuis: { label: "Kuis" },
  modul: { label: "Modul ajar" },
  nilaiAkhir: { label: "Nilai akhir final" },
};

const number = new Intl.NumberFormat("id-ID", { maximumFractionDigits: 1 });

/** Tabel isi laporan. Kolom mengikuti kunci data yang tersimpan */
export function ReportTable({ data }: { data: unknown }) {
  const rows = Array.isArray(data) ? (data as Record<string, unknown>[]).filter((r) => r && typeof r === "object") : [];
  if (rows.length === 0) return <EmptyState title="Laporan ini belum punya data" description="Perbarui data untuk mengisi dari kondisi terkini." />;
  const keys = [...new Set(rows.flatMap((r) => Object.keys(r)))];
  const label = (key: string) => COLUMN[key]?.label ?? key;
  const show = (value: unknown, key: string) =>
    value === null || value === undefined ? "-" : typeof value === "number" ? `${number.format(value)}${COLUMN[key]?.percent ? "%" : ""}` : String(value);
  const [head, ...rest] = keys;
  return (
    <>
      <ul className="divide-y divide-line md:hidden">
        {rows.map((row, i) => (
          <li key={i} className="py-3">
            <p className="font-semibold wrap-break-word">{show(row[head], head)}</p>
            <dl className="mt-1.5 grid grid-cols-[minmax(0,1fr)_auto] gap-x-4 gap-y-1 text-sm">
              {rest.map((key) => (
                <div key={key} className="contents">
                  <dt className="text-ink-muted">{label(key)}</dt>
                  <dd className={typeof row[key] === "number" ? "text-right font-semibold tabular-nums" : "text-right wrap-break-word"}>{show(row[key], key)}</dd>
                </div>
              ))}
            </dl>
          </li>
        ))}
      </ul>
      <table className="hidden w-full text-sm md:table">
        <thead>
          <tr className="border-b border-line text-left">
            {keys.map((key) => (
              <th key={key} scope="col" className="px-3 py-2.5 font-display text-xs font-bold text-ink-muted">
                {label(key)}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-line">
          {rows.map((row, i) => (
            <tr key={i}>
              {keys.map((key) => (
                <td key={key} className={typeof row[key] === "number" ? "px-3 py-2.5 font-semibold tabular-nums" : "px-3 py-2.5"}>
                  {show(row[key], key)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </>
  );
}
