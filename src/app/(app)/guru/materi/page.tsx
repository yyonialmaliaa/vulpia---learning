import { ChevronRight, Plus } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { ButtonLink } from "@/components/ui/button";
import { Card, CardHeader } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { FilterChips } from "@/components/ui/filter-chips";
import { PageHeader } from "@/components/ui/page-header";
import { requireTeacher } from "@/lib/auth/dal";
import { getActiveSemester } from "@/lib/data/period";
import { formatShortDate } from "@/lib/datetime";
import { MATERIAL_TYPE } from "@/lib/materials";
import { prisma } from "@/lib/prisma";

export const metadata: Metadata = { title: "Materi" };

export default async function TeacherMaterialsPage({ searchParams }: PageProps<"/guru/materi">) {
  const user = await requireTeacher();
  const params = await searchParams;
  const semester = await getActiveSemester();
  const courses = await prisma.course.findMany({
    where: { teacherId: user.teacherId, semesterId: semester?.id ?? "", isArchived: false },
    orderBy: [{ classGroup: { name: "asc" } }, { subject: { name: "asc" } }],
    select: { id: true, subject: { select: { name: true } }, classGroup: { select: { name: true, _count: { select: { enrollments: true } } } } },
  });
  const course = courses.find((c) => c.id === params.kelas);
  const status = params.status === "draf" ? "DRAFT" : params.status === "terbit" ? "PUBLISHED" : undefined;

  const materials = await prisma.material.findMany({
    where: { courseId: course ? course.id : { in: courses.map((c) => c.id) }, ...(status ? { status } : {}) },
    orderBy: [{ updatedAt: "desc" }],
    take: 80,
    select: {
      id: true,
      courseId: true,
      title: true,
      type: true,
      status: true,
      publishedAt: true,
      updatedAt: true,
      section: { select: { title: true } },
      _count: { select: { progress: { where: { completedAt: { not: null } } } } },
    },
  });
  const courseById = new Map(courses.map((c) => [c.id, c]));
  const href = (changes: Record<string, string>) => {
    const query = new URLSearchParams(Object.entries({ kelas: course?.id ?? "", status: typeof params.status === "string" ? params.status : "", ...changes }).filter(([, v]) => v));
    return query.size ? `/guru/materi?${query}` : "/guru/materi";
  };

  return (
    <>
      <PageHeader
        title="Materi"
        description="Semua materi di kelas yang kamu ampu."
        actions={
          <ButtonLink href={course ? `/guru/kelas/${course.id}/materi/baru` : "/guru/materi/baru"}>
            <Plus aria-hidden />
            Tambah materi
          </ButtonLink>
        }
      />
      <Card className="mb-6 space-y-3">
        <FilterChips
          label="Pilih kelas"
          chips={[
            { key: "", label: "Semua kelas", href: href({ kelas: "" }), active: !course },
            ...courses.map((c) => ({ key: c.id, label: `${c.subject.name} · ${c.classGroup.name}`, href: href({ kelas: c.id }), active: c.id === course?.id })),
          ]}
        />
        <FilterChips
          label="Status materi"
          chips={[
            { key: "", label: "Semua status", href: href({ status: "" }), active: !status },
            { key: "terbit", label: "Terbit", href: href({ status: "terbit" }), active: status === "PUBLISHED" },
            { key: "draf", label: "Draf", href: href({ status: "draf" }), active: status === "DRAFT" },
          ]}
        />
      </Card>
      {materials.length === 0 ? (
        <Card>
          <EmptyState title="Belum ada materi" description="Buka salah satu kelas untuk menambahkan materi." />
        </Card>
      ) : (
        <Card>
          <CardHeader title={`${materials.length} materi`} description="Diurutkan dari yang terakhir diubah." />
          <ul className="divide-y divide-line">
            {materials.map((material) => {
              const meta = MATERIAL_TYPE[material.type];
              const owner = courseById.get(material.courseId);
              return (
                <li key={material.id}>
                  <Link href={`/guru/kelas/${material.courseId}/materi/${material.id}`} className="group flex items-center gap-3 py-3">
                    <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-primary-50 text-primary-600">
                      <meta.icon className="size-[18px]" aria-hidden />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block wrap-break-word font-display text-sm font-bold group-hover:text-primary-700">{material.title}</span>
                      <span className="block wrap-break-word text-xs text-ink-muted">
                        {owner?.subject.name} {owner?.classGroup.name}
                        {material.section && ` · ${material.section.title}`}
                      </span>
                    </span>
                    {material.status === "PUBLISHED" ? (
                      <span className="hidden shrink-0 text-right text-xs text-ink-soft sm:block">
                        {material._count.progress}/{owner?.classGroup._count.enrollments ?? 0} selesai
                        <br />
                        {material.publishedAt && formatShortDate(material.publishedAt)}
                      </span>
                    ) : (
                      <Badge tone="slate">Draf</Badge>
                    )}
                    <ChevronRight className="size-5 shrink-0 text-ink-muted" aria-hidden />
                  </Link>
                </li>
              );
            })}
          </ul>
        </Card>
      )}
    </>
  );
}
