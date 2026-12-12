import { Plus } from "lucide-react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { TeacherQuizzesTab } from "@/components/assessments/assessment-lists";
import { CourseHeader, CourseTabs } from "@/components/courses/course-header";
import { TeacherAssignmentsTab } from "@/components/courses/teacher-assignments-tab";
import { TeacherMaterialsTab } from "@/components/courses/teacher-materials-tab";
import { TeacherModulesTab } from "@/components/courses/teacher-modules-tab";
import { TeacherStudentsTab } from "@/components/courses/teacher-students-tab";
import { Alert } from "@/components/ui/alert";
import { ButtonLink } from "@/components/ui/button";
import { requireTeacher } from "@/lib/auth/dal";
import { getTeacherCourse } from "@/lib/courses/access";
import { prisma } from "@/lib/prisma";

const TABS = ["materi", "tugas", "kuis", "modul", "peserta"] as const;
type Tab = (typeof TABS)[number];

export async function generateMetadata({ params }: PageProps<"/guru/kelas/[id]">): Promise<Metadata> {
  const user = await requireTeacher();
  const { id } = await params;
  const course = await getTeacherCourse(id, user.teacherId);
  return { title: course ? `${course.subject.name} ${course.classGroup.name}` : "Kelas" };
}

export default async function TeacherCoursePage({ params, searchParams }: PageProps<"/guru/kelas/[id]">) {
  const user = await requireTeacher();
  const { id } = await params;
  const query = await searchParams;
  const course = await getTeacherCourse(id, user.teacherId);
  if (!course) notFound();

  const tab: Tab = TABS.find((t) => t === query.tab) ?? "materi";
  const editable = !course.isArchived && course.semester.status !== "ARCHIVED";
  const [materialCount, assignmentCount, quizCount, moduleCount] = await Promise.all([
    prisma.material.count({ where: { courseId: course.id } }),
    prisma.assignment.count({ where: { courseId: course.id } }),
    prisma.assessment.count({ where: { courseId: course.id } }),
    prisma.teachingModule.count({ where: { courseId: course.id } }),
  ]);
  const base = `/guru/kelas/${course.id}`;

  return (
    <>
      <CourseHeader
        course={course}
        backHref="/guru/kelas"
        aside={
          editable &&
          (tab === "tugas" ? (
            <ButtonLink href={`${base}/tugas/baru`}>
              <Plus aria-hidden />
              Buat tugas
            </ButtonLink>
          ) : tab === "kuis" ? (
            <ButtonLink href={`${base}/kuis/baru`}>
              <Plus aria-hidden />
              Buat kuis
            </ButtonLink>
          ) : tab === "materi" ? (
            <ButtonLink href={`${base}/materi/baru`}>
              <Plus aria-hidden />
              Tambah materi
            </ButtonLink>
          ) : null)
        }
      />
      <CourseTabs
        tabs={[
          { key: "materi", label: "Materi", href: `${base}?tab=materi`, active: tab === "materi", count: materialCount },
          { key: "tugas", label: "Tugas", href: `${base}?tab=tugas`, active: tab === "tugas", count: assignmentCount },
          { key: "kuis", label: "Kuis", href: `${base}?tab=kuis`, active: tab === "kuis", count: quizCount },
          { key: "modul", label: "Modul ajar", href: `${base}?tab=modul`, active: tab === "modul", count: moduleCount },
          { key: "peserta", label: "Peserta", href: `${base}?tab=peserta`, active: tab === "peserta", count: course.classGroup._count.enrollments },
        ]}
      />

      {tab === "materi" && query.disimpan === "terbit" && (
        <Alert kind="success" className="mb-6">
          Materi terbit. Siswa sudah bisa membukanya dari halaman kelas.
        </Alert>
      )}
      {tab === "materi" && query.disimpan === "draf" && (
        <Alert kind="info" className="mb-6">
          Materi disimpan sebagai draf. Siswa belum bisa melihatnya sampai kamu terbitkan.
        </Alert>
      )}
      {!editable && (
        <Alert kind="info" className="mb-6">
          Semester kelas ini sudah diarsipkan, jadi isinya hanya bisa dilihat.
        </Alert>
      )}

      {tab === "materi" && <TeacherMaterialsTab courseId={course.id} students={course.classGroup._count.enrollments} editable={editable} />}
      {tab === "tugas" && <TeacherAssignmentsTab courseId={course.id} students={course.classGroup._count.enrollments} />}
      {tab === "kuis" && <TeacherQuizzesTab courseId={course.id} students={course.classGroup._count.enrollments} editable={editable} />}
      {tab === "modul" && (
        <TeacherModulesTab
          courseId={course.id}
          editable={editable}
          editId={typeof query.modul === "string" ? query.modul : undefined}
          notice={typeof query.disimpan === "string" ? query.disimpan : undefined}
        />
      )}
      {tab === "peserta" && <TeacherStudentsTab course={course} />}
    </>
  );
}
