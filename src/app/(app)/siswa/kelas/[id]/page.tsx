import { Megaphone } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { StudentQuizzesTab } from "@/components/assessments/assessment-lists";
import { CourseHeader, CourseTabs } from "@/components/courses/course-header";
import { StudentAssignmentsTab } from "@/components/courses/student-assignments-tab";
import { StudentMaterialsTab } from "@/components/courses/student-materials-tab";
import { requireStudent } from "@/lib/auth/dal";
import { getStudentCourse } from "@/lib/courses/access";
import { addDays, timeAgo } from "@/lib/datetime";
import { prisma } from "@/lib/prisma";

const TABS = ["materi", "tugas", "kuis"] as const;
type Tab = (typeof TABS)[number];

export async function generateMetadata({ params }: PageProps<"/siswa/kelas/[id]">): Promise<Metadata> {
  const user = await requireStudent();
  const { id } = await params;
  const course = await getStudentCourse(id, user.studentId);
  return { title: course?.subject.name ?? "Kelas" };
}

export default async function StudentCoursePage({ params, searchParams }: PageProps<"/siswa/kelas/[id]">) {
  const user = await requireStudent();
  const { id } = await params;
  const query = await searchParams;
  const course = await getStudentCourse(id, user.studentId);
  if (!course) notFound();

  const tab: Tab = TABS.find((t) => t === query.tab) ?? "materi";
  const [materialCount, assignmentCount, quizCount, latestNews] = await Promise.all([
    prisma.material.count({ where: { courseId: course.id, status: "PUBLISHED" } }),
    prisma.assignment.count({ where: { courseId: course.id, status: "PUBLISHED" } }),
    prisma.assessment.count({ where: { courseId: course.id, status: "PUBLISHED" } }),
    prisma.announcement.findFirst({
      where: { courseId: course.id, publishedAt: { gte: addDays(new Date(), -14), lte: new Date() } },
      orderBy: [{ isPinned: "desc" }, { publishedAt: "desc" }],
      select: { id: true, title: true, content: true, publishedAt: true },
    }),
  ]);
  const base = `/siswa/kelas/${course.id}`;

  return (
    <>
      <CourseHeader course={course} backHref="/siswa/kelas" />
      <CourseTabs
        tabs={[
          { key: "materi", label: "Materi", href: `${base}?tab=materi`, active: tab === "materi", count: materialCount },
          { key: "tugas", label: "Tugas", href: `${base}?tab=tugas`, active: tab === "tugas", count: assignmentCount },
          { key: "kuis", label: "Kuis", href: `${base}?tab=kuis`, active: tab === "kuis", count: quizCount },
        ]}
      />
      {latestNews && (
        <Link
          href={`/siswa/pengumuman#p-${latestNews.id}`}
          className="mb-6 flex items-start gap-3 rounded-2xl bg-periwinkle-100 p-4 transition hover:bg-periwinkle-200"
        >
          <Megaphone className="mt-0.5 size-5 shrink-0 text-periwinkle-700" aria-hidden />
          <span className="min-w-0">
            <span className="block font-display text-sm font-bold">{latestNews.title}</span>
            <span className="line-clamp-2 text-sm text-ink-soft">{latestNews.content}</span>
            <span className="text-xs text-ink-muted">{timeAgo(latestNews.publishedAt)}</span>
          </span>
        </Link>
      )}
      {tab === "materi" && <StudentMaterialsTab courseId={course.id} studentId={user.studentId} />}
      {tab === "tugas" && <StudentAssignmentsTab courseId={course.id} studentId={user.studentId} />}
      {tab === "kuis" && <StudentQuizzesTab courseId={course.id} studentId={user.studentId} />}
    </>
  );
}
