import { ArrowLeft } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { CreateUserForm } from "@/components/admin/user-form";
import { Card } from "@/components/ui/card";
import { PageHeader } from "@/components/ui/page-header";
import { importYear } from "@/lib/admin/import";
import { requireRole } from "@/lib/auth/dal";
import { prisma } from "@/lib/prisma";

export const metadata: Metadata = { title: "Tambah pengguna" };

export default async function NewUserPage() {
  await requireRole("ADMIN");
  const year = await importYear();
  const groups = year
    ? await prisma.classGroup.findMany({ where: { academicYearId: year.id }, orderBy: [{ gradeLevel: "asc" }, { name: "asc" }], select: { id: true, name: true } })
    : [];

  return (
    <>
      <Link href="/admin/pengguna" className="mb-3 inline-flex items-center gap-1 text-sm font-semibold text-primary-600 hover:text-primary-700">
        <ArrowLeft className="size-4" aria-hidden />
        Pengguna
      </Link>
      <PageHeader
        title="Tambah pengguna"
        description="Pengguna masuk dengan username dan password. Untuk siswa, username otomatis sama dengan NIS. Password sementara dibuat otomatis."
      />
      <div className="grid gap-6 xl:grid-cols-12">
        <Card className="xl:col-span-7">
          <CreateUserForm groups={groups} />
        </Card>
        <Card surface="bg-periwinkle-50" className="h-fit xl:col-span-5">
          <h2 className="font-display text-lg font-extrabold">Setelah akun dibuat</h2>
          <ol className="mt-3 space-y-3 text-sm text-ink-soft">
            {[
              "Berikan username dan password sementara ke pemilik akun secara langsung, jangan lewat grup.",
              "Saat pertama masuk, pemilik akun wajib membuat password sendiri.",
              "Siswa yang belum dipilih rombelnya bisa ditempatkan nanti lewat menu Kelas & Rombel.",
              "Untuk guru, penugasan mengajar diatur oleh Waka Kurikulum.",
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
