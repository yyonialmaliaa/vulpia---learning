import { DatabaseBackup, Download, ShieldCheck } from "lucide-react";
import type { Metadata } from "next";
import { ExportForm } from "@/components/admin/export-form";
import { Badge, type BadgeTone } from "@/components/ui/badge";
import { Card, CardHeader } from "@/components/ui/card";
import { PageHeader } from "@/components/ui/page-header";
import type { ExportStatus } from "@/generated/prisma/enums";
import { requireRole } from "@/lib/auth/dal";
import { formatDateTime } from "@/lib/datetime";
import { prisma } from "@/lib/prisma";
import { formatNumber } from "@/lib/utils";

export const metadata: Metadata = { title: "Backup & Ekspor" };

const STATUS: Record<ExportStatus, { label: string; tone: BadgeTone }> = {
  PENDING: { label: "Diproses", tone: "amber" },
  COMPLETED: { label: "Siap", tone: "lime" },
  FAILED: { label: "Gagal", tone: "red" },
};
const DATASET_LABEL: Record<string, string> = { pengguna: "Data pengguna", siswa: "Data siswa", guru: "Data guru", "nilai-akhir": "Nilai akhir" };
const REGION: Record<string, string> = { "ap-southeast-1": "Singapura", "ap-southeast-2": "Sydney", "us-east-1": "Virginia", "eu-central-1": "Frankfurt" };

/** Hanya nama region yang diambil dari alamat database, bukan alamat lengkapnya */
function databaseRegion() {
  const url = process.env.DATABASE_URL_POOLED ?? process.env.DATABASE_URL ?? "";
  const match = url.match(/\.([a-z]{2}-[a-z]+-\d)\.aws\.neon\.tech/);
  return match ? `${match[1]}${REGION[match[1]] ? ` (${REGION[match[1]]})` : ""}` : null;
}

export default async function BackupPage() {
  await requireRole("ADMIN");
  const [exports, users, students, submissions, lastChange] = await Promise.all([
    prisma.dataExport.findMany({
      orderBy: { createdAt: "desc" },
      take: 15,
      select: { id: true, scope: true, status: true, rowCount: true, createdAt: true, fileId: true, requestedBy: { select: { name: true } } },
    }),
    prisma.user.count(),
    prisma.student.count(),
    prisma.submission.count(),
    prisma.auditLog.findFirst({ orderBy: { createdAt: "desc" }, select: { createdAt: true } }),
  ]);
  const region = databaseRegion();

  return (
    <>
      <PageHeader title="Backup & Ekspor" description="Status cadangan database dan ekspor data sekolah ke CSV untuk arsip atau dibuka di Excel." />
      <div className="grid gap-6 xl:grid-cols-12">
        <div className="min-w-0 space-y-6 xl:col-span-5">
          <Card surface="bg-secondary-100">
            <div className="flex items-start gap-3">
              <span className="grid size-12 shrink-0 place-items-center rounded-2xl bg-white text-secondary-800">
                <ShieldCheck className="size-6" aria-hidden />
              </span>
              <div>
                <h2 className="font-display text-lg font-bold">Backup otomatis aktif</h2>
                <p className="mt-1 text-sm leading-relaxed text-ink-soft">
                  Database disimpan di Neon dengan pemulihan ke titik waktu tertentu. Kalau ada data yang terhapus tidak sengaja, pemulihan dilakukan dari konsol Neon oleh pengelola teknis, bukan dari aplikasi ini.
                </p>
              </div>
            </div>
            <dl className="mt-5 space-y-2 rounded-2xl bg-white/80 p-4 text-sm">
              {region && (
                <div className="flex justify-between gap-3">
                  <dt className="text-ink-muted">Lokasi server</dt>
                  <dd className="font-semibold">{region}</dd>
                </div>
              )}
              <div className="flex justify-between gap-3">
                <dt className="text-ink-muted">Perubahan data terakhir</dt>
                <dd className="font-semibold">{lastChange ? formatDateTime(lastChange.createdAt) : "-"}</dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-ink-muted">Isi saat ini</dt>
                <dd className="text-right font-semibold">
                  {formatNumber(users)} akun, {formatNumber(students)} siswa, {formatNumber(submissions)} pengumpulan
                </dd>
              </div>
            </dl>
          </Card>
          <Card>
            <CardHeader title="File yang diunggah" />
            <p className="text-sm leading-relaxed text-ink-soft">
              File materi, tugas, dan modul ajar tersimpan di folder penyimpanan server, terpisah dari database. Sertakan folder itu saat mencadangkan server.
            </p>
          </Card>
        </div>

        <div className="min-w-0 space-y-6 xl:col-span-7">
          <Card>
            <CardHeader title="Ekspor data" description="File CSV tersimpan di riwayat di bawah dan hanya bisa diunduh admin." />
            <ExportForm />
          </Card>
          <Card padding="none">
            <div className="px-5 pt-5 sm:px-6 sm:pt-6">
              <CardHeader title="Riwayat ekspor" className="mb-2" />
            </div>
            {exports.length === 0 ? (
              <p className="px-5 pb-5 text-sm text-ink-muted sm:px-6">Belum ada ekspor.</p>
            ) : (
              <ul className="divide-y divide-line">
                {exports.map((e) => (
                  <li key={e.id} className="flex items-center gap-3 px-5 py-3 sm:px-6">
                    <DatabaseBackup className="size-5 shrink-0 text-primary-500" aria-hidden />
                    <span className="min-w-0 flex-1">
                      <span className="block wrap-break-word text-sm font-semibold">{DATASET_LABEL[e.scope] ?? e.scope}</span>
                      <span className="block wrap-break-word text-xs text-ink-muted">
                        {e.requestedBy.name} · {formatDateTime(e.createdAt)}
                        {e.rowCount !== null && ` · ${formatNumber(e.rowCount)} baris`}
                      </span>
                    </span>
                    <Badge tone={STATUS[e.status].tone}>{STATUS[e.status].label}</Badge>
                    {e.fileId && (
                      <a href={`/api/files/${e.fileId}?unduh=1`} className="inline-flex size-9 items-center justify-center rounded-full text-primary-700 hover:bg-primary-50" aria-label={`Unduh ${DATASET_LABEL[e.scope] ?? e.scope}`}>
                        <Download className="size-4" aria-hidden />
                      </a>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>
      </div>
    </>
  );
}
