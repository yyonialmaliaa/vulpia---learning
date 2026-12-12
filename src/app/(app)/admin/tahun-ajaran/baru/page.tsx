import { ArrowLeft } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { YearForm } from "@/components/admin/year-form";
import { Card } from "@/components/ui/card";
import { PageHeader } from "@/components/ui/page-header";
import { requireRole } from "@/lib/auth/dal";
import { prisma } from "@/lib/prisma";

export const metadata: Metadata = { title: "Buka tahun ajaran" };

export default async function NewAcademicYearPage() {
  await requireRole("ADMIN");
  const [latest, curricula] = await Promise.all([
    prisma.academicYear.findFirst({ orderBy: { startDate: "desc" }, select: { name: true, curriculumId: true } }),
    prisma.curriculum.findMany({ where: { isActive: true }, orderBy: { name: "asc" }, select: { id: true, name: true } }),
  ]);
  const first = latest ? Number(latest.name.slice(0, 4)) + 1 : new Date().getFullYear();

  return (
    <>
      <Link href="/admin/tahun-ajaran" className="mb-3 inline-flex items-center gap-1 text-sm font-semibold text-primary-600 hover:text-primary-700">
        <ArrowLeft className="size-4" aria-hidden />
        Tahun Ajaran
      </Link>
      <PageHeader
        title="Buka tahun ajaran"
        description="Tahun ajaran baru dibuka dengan status direncanakan. Dashboard baru beralih setelah semesternya diaktifkan."
      />
      <div className="grid gap-6 xl:grid-cols-12">
        <Card className="xl:col-span-7">
          <YearForm
            curricula={curricula}
            defaults={{
              name: `${first}/${first + 1}`,
              curriculumId: latest?.curriculumId ?? curricula[0]?.id ?? "",
              ganjilStart: `${first}-07-13`,
              ganjilEnd: `${first}-12-18`,
              genapStart: `${first + 1}-01-04`,
              genapEnd: `${first + 1}-06-26`,
            }}
          />
        </Card>
        <Card surface="bg-periwinkle-50" className="h-fit xl:col-span-5">
          <h2 className="font-display text-lg font-extrabold">Urutan pergantian tahun</h2>
          <ol className="mt-3 space-y-3 text-sm text-ink-soft">
            {[
              "Buka tahun ajaran baru di halaman ini.",
              "Buat rombel tahun baru dan tempatkan siswa, termasuk kenaikan kelas.",
              "Waka Kurikulum mengisi penugasan guru dan jadwal pelajaran.",
              "Aktifkan semester ganjil tahun baru. Tahun lama otomatis masuk arsip.",
            ].map((step, i) => (
              <li key={step} className="flex gap-3">
                <span className="grid size-6 shrink-0 place-items-center rounded-full bg-white font-display text-xs font-bold text-periwinkle-700">
                  {i + 1}
                </span>
                <span>{step}</span>
              </li>
            ))}
          </ol>
        </Card>
      </div>
    </>
  );
}
