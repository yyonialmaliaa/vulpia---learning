import { ChevronRight, CircleCheck } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { FilterChips } from "@/components/ui/filter-chips";
import { PageHeader } from "@/components/ui/page-header";
import { requireStudent } from "@/lib/auth/dal";
import { getStudentCourses } from "@/lib/courses/student";
import { formatShortDate } from "@/lib/datetime";
import { MATERIAL_TYPE } from "@/lib/materials";
import { prisma } from "@/lib/prisma";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Materi" };

export default async function StudentMaterialsPage({ searchParams }: PageProps<"/siswa/materi">) {
  const user = await requireStudent();
  const { status } = await searchParams;
  const { courses } = await getStudentCourses(user.studentId);
  const courseIds = courses.map((c) => c.id);
  const filter = status === "selesai" ? "selesai" : status === "semua" ? "semua" : "belum";

  const materials = await prisma.material.findMany({
    where: {
      courseId: { in: courseIds },
      status: "PUBLISHED",
      ...(filter === "belum" ? { progress: { none: { studentId: user.studentId, completedAt: { not: null } } } } : {}),
      ...(filter === "selesai" ? { progress: { some: { studentId: user.studentId, completedAt: { not: null } } } } : {}),
    },
    orderBy: { publishedAt: "desc" },
    take: 60,
    select: {
      id: true,
      title: true,
      type: true,
      publishedAt: true,
      course: { select: { subject: { select: { name: true } } } },
      section: { select: { title: true } },
      progress: { where: { studentId: user.studentId }, select: { completedAt: true } },
    },
  });

  return (
    <>
      <PageHeader title="Materi" description="Materi terbaru dari semua kelasmu. Lanjutkan yang belum selesai, atau buka lagi untuk mengulang." />
      <div className="mb-6">
        <FilterChips
          label="Saring materi"
          surface="white"
          chips={[
            { key: "belum", label: "Belum selesai", href: "/siswa/materi", active: filter === "belum" },
            { key: "selesai", label: "Sudah selesai", href: "/siswa/materi?status=selesai", active: filter === "selesai" },
            { key: "semua", label: "Semua", href: "/siswa/materi?status=semua", active: filter === "semua" },
          ]}
        />
      </div>
      {materials.length === 0 ? (
        <Card>
          <EmptyState
            pose={filter === "belum" ? "cheer" : "sleep"}
            title={filter === "belum" ? "Semua materi sudah selesai" : "Belum ada materi"}
            description={filter === "belum" ? "Kerja bagus! Materi baru akan muncul di sini." : undefined}
          />
        </Card>
      ) : (
        <ul className="grid grid-cols-1 gap-3 lg:grid-cols-2">
          {materials.map((material) => {
            const meta = MATERIAL_TYPE[material.type];
            const done = Boolean(material.progress[0]?.completedAt);
            return (
              <li key={material.id}>
                <Link
                  href={`/siswa/materi/${material.id}`}
                  className="group flex items-center gap-4 rounded-2xl bg-white p-4 shadow-card transition hover:ring-1 hover:ring-primary-200"
                >
                  <span
                    className={cn(
                      "grid size-12 shrink-0 place-items-center rounded-2xl",
                      done ? "bg-secondary-300 text-secondary-950" : "bg-primary-50 text-primary-600",
                    )}
                  >
                    {done ? <CircleCheck className="size-5" aria-label="Selesai" /> : <meta.icon className="size-5" aria-hidden />}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block wrap-break-word font-display text-[11px] font-bold text-primary-600">{material.course.subject.name}</span>
                    <span className="block wrap-break-word font-display font-bold">{material.title}</span>
                    <span className="block wrap-break-word text-xs text-ink-muted">
                      {meta.label}
                      {material.section && ` · ${material.section.title}`}
                      {material.publishedAt && ` · ${formatShortDate(material.publishedAt)}`}
                    </span>
                  </span>
                  <ChevronRight className="size-5 shrink-0 text-ink-muted transition group-hover:translate-x-0.5" aria-hidden />
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </>
  );
}
