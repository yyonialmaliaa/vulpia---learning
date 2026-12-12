import { ArrowLeft, ChevronRight } from "lucide-react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";
import { getActiveSemester } from "@/lib/data/period";
import { prisma } from "@/lib/prisma";
import { subjectStyle } from "@/lib/subjects";
import { CARD_TONES } from "@/lib/tones";
import { cn } from "@/lib/utils";

/** Pilih kelas dulu sebelum membuat isi baru. Kalau guru hanya punya satu kelas, langsung ke formnya. */
export async function CoursePicker({ teacherId, title, back, target }: { teacherId: string; title: string; back: { href: string; label: string }; target: (courseId: string) => string }) {
  const semester = await getActiveSemester();
  const courses = await prisma.course.findMany({
    where: { teacherId, semesterId: semester?.id ?? "", isArchived: false },
    orderBy: [{ classGroup: { name: "asc" } }, { subject: { name: "asc" } }],
    select: { id: true, subject: { select: { code: true, name: true } }, classGroup: { select: { name: true, _count: { select: { enrollments: true } } } } },
  });
  if (courses.length === 1) redirect(target(courses[0].id));
  return (
    <>
      <Link href={back.href} className="mb-3 inline-flex items-center gap-1 text-sm font-semibold text-primary-600 hover:text-primary-700">
        <ArrowLeft className="size-4" aria-hidden />
        {back.label}
      </Link>
      <PageHeader title={title} description="Pilih kelasnya dulu." />
      {courses.length === 0 ? (
        <Card>
          <EmptyState title="Belum ada kelas" description="Kamu belum punya kelas yang diampu di semester ini." />
        </Card>
      ) : (
        <ul className="grid max-w-4xl gap-2 sm:grid-cols-2">
          {courses.map((c) => (
            <li key={c.id}>
              <Link href={target(c.id)} className="group relative flex items-center gap-3 overflow-hidden rounded-2xl bg-white p-4 pl-5 shadow-card transition hover:ring-1 hover:ring-primary-200">
                <span className={cn("absolute inset-y-0 left-0 w-1", CARD_TONES[subjectStyle(c.subject.code).tone].accent)} aria-hidden />
                <span className="min-w-0 flex-1">
                  <span className="block wrap-break-word font-display font-bold">{c.subject.name}</span>
                  <span className="block text-sm text-ink-muted">
                    {c.classGroup.name} · {c.classGroup._count.enrollments} siswa
                  </span>
                </span>
                <ChevronRight className="size-5 shrink-0 text-ink-muted transition group-hover:translate-x-0.5" aria-hidden />
              </Link>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
