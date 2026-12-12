import { ArrowLeft } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { ImportForm } from "@/components/admin/import-form";
import { Card, CardHeader } from "@/components/ui/card";
import { FilterChips } from "@/components/ui/filter-chips";
import { PageHeader } from "@/components/ui/page-header";
import { importYear, IMPORT_COLUMNS, MAX_IMPORT_ROWS } from "@/lib/admin/import";
import { requireRole } from "@/lib/auth/dal";

export const metadata: Metadata = { title: "Impor akun" };

const COLUMN_HINT: Record<string, string> = {
  nis: "Nomor induk siswa. Jadi username kalau kolom username kosong.",
  nama: "Nama lengkap.",
  jenis_kelamin: "L atau P.",
  nisn: "10 angka.",
  rombel: "Nama rombel persis seperti di aplikasi, misalnya X PPLG 1.",
  username: "Huruf kecil, angka, titik, garis bawah, atau strip.",
  nip: "NIP atau nomor pegawai.",
  peran: "guru, kurikulum, kepala sekolah, atau admin. Gabungkan dengan +, misalnya guru+kurikulum. Kosong berarti guru.",
};

export default async function ImportUsersPage({ searchParams }: PageProps<"/admin/pengguna/impor">) {
  await requireRole("ADMIN");
  const { jenis } = await searchParams;
  const kind = jenis === "guru" ? "guru" : "siswa";
  const year = kind === "siswa" ? await importYear() : null;
  const columns = IMPORT_COLUMNS[kind];

  return (
    <>
      <Link href="/admin/pengguna" className="mb-3 inline-flex items-center gap-1 text-sm font-semibold text-primary-600 hover:text-primary-700">
        <ArrowLeft className="size-4" aria-hidden />
        Pengguna
      </Link>
      <PageHeader title="Impor akun" description={`Buat banyak akun sekaligus dari file CSV, maksimal ${MAX_IMPORT_ROWS} baris sekali impor. File bisa disimpan dari Excel atau Google Sheets.`} />
      <div className="mb-6">
        <FilterChips
          label="Jenis akun"
          surface="white"
          chips={[
            { key: "siswa", label: "Siswa", href: "/admin/pengguna/impor?jenis=siswa", active: kind === "siswa" },
            { key: "guru", label: "Guru dan staf", href: "/admin/pengguna/impor?jenis=guru", active: kind === "guru" },
          ]}
        />
      </div>
      <div className="grid gap-6 xl:grid-cols-12">
        <Card className="min-w-0 xl:col-span-8">
          <ImportForm key={kind} kind={kind} />
        </Card>
        <Card className="min-w-0 xl:col-span-4 xl:self-start">
          <CardHeader title="Kolom file" description="Baris pertama berisi judul kolom. Urutannya bebas." />
          <dl className="space-y-3 text-sm">
            {[...columns.required, ...columns.optional].map((c) => (
              <div key={c}>
                <dt className="font-mono text-[13px] font-semibold">
                  {c}
                  {columns.required.includes(c) ? "" : <span className="font-sans font-normal text-ink-muted"> (opsional)</span>}
                </dt>
                <dd className="text-ink-soft">{COLUMN_HINT[c]}</dd>
              </div>
            ))}
          </dl>
          {kind === "siswa" && (
            <p className="mt-4 rounded-xl bg-canvas p-3 text-sm text-ink-soft">
              {year ? `Siswa dengan kolom rombel langsung masuk rombel tahun ajaran ${year.name}.` : "Belum ada tahun ajaran, jadi kolom rombel belum bisa dipakai. Siswa tetap bisa diimpor dan ditempatkan nanti."}
            </p>
          )}
        </Card>
      </div>
    </>
  );
}
