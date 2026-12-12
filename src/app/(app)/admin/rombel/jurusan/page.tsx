import type { Metadata } from "next";
import { MajorForm, MajorRow } from "@/components/admin/major-forms";
import { StructureTabs } from "@/components/admin/structure-tabs";
import { Card, CardHeader } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";
import { requireRole } from "@/lib/auth/dal";
import { prisma } from "@/lib/prisma";

export const metadata: Metadata = { title: "Jurusan" };

export default async function MajorsPage() {
  await requireRole("ADMIN");
  const majors = await prisma.major.findMany({
    orderBy: [{ isActive: "desc" }, { code: "asc" }],
    select: { id: true, code: true, name: true, isActive: true, _count: { select: { classGroups: true, curriculumSubjects: true } } },
  });
  return (
    <>
      <PageHeader title="Kelas & Rombel" description="Jurusan atau konsentrasi keahlian yang dipakai rombel dan struktur kurikulum." />
      <StructureTabs active="jurusan" />
      <div className="grid gap-6 xl:grid-cols-12">
        <Card className="min-w-0 xl:col-span-7 xl:self-start">
          <CardHeader title="Daftar jurusan" description="Jurusan yang sudah dipakai rombel tidak bisa dihapus, hanya dinonaktifkan." />
          {majors.length === 0 ? (
            <EmptyState title="Belum ada jurusan" description="Untuk SMA tanpa jurusan, bagian ini boleh dilewati." />
          ) : (
            <div className="divide-y divide-line">
              {majors.map((m) => (
                <MajorRow
                  key={m.id}
                  major={{ id: m.id, code: m.code, name: m.name, isActive: m.isActive, classGroups: m._count.classGroups, used: m._count.classGroups + m._count.curriculumSubjects > 0 }}
                />
              ))}
            </div>
          )}
        </Card>
        <Card className="min-w-0 xl:col-span-5 xl:self-start">
          <CardHeader title="Tambah jurusan" />
          <MajorForm />
        </Card>
      </div>
    </>
  );
}
