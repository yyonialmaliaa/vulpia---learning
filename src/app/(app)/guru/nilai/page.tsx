import { Award, CheckCheck, Download, Scale, Users } from "lucide-react";
import type { Metadata } from "next";
import { FinalGradeForm } from "@/components/grades/final-grade-form";
import { Alert } from "@/components/ui/alert";
import { buttonStyles } from "@/components/ui/button";
import { Card, CardHeader } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { FilterChips } from "@/components/ui/filter-chips";
import { PageHeader } from "@/components/ui/page-header";
import { StatTile } from "@/components/ui/stat-tile";
import { requireTeacher } from "@/lib/auth/dal";
import { getTeacherCourse } from "@/lib/courses/access";
import { getActiveSemester } from "@/lib/data/period";
import { COMPONENTS, getGradebook, predicate, PREDICATE_TEXT } from "@/lib/grades";
import { prisma } from "@/lib/prisma";
import { formatDecimal } from "@/lib/utils";

export const metadata: Metadata = { title: "Nilai" };

export default async function TeacherGradesPage({ searchParams }: PageProps<"/guru/nilai">) {
  const user = await requireTeacher();
  const { kelas } = await searchParams;
  const semester = await getActiveSemester();
  const courses = await prisma.course.findMany({
    where: { teacherId: user.teacherId, semesterId: semester?.id ?? "", isArchived: false },
    orderBy: [{ classGroup: { name: "asc" } }, { subject: { name: "asc" } }],
    select: { id: true, subject: { select: { name: true } }, classGroup: { select: { name: true } } },
  });
  const header = (
    <PageHeader
      title="Nilai"
      description="Rekap nilai tugas, kuis, STS, dan SAS per kelas. Nilai akhir dihitung dengan bobot dari kurikulum, lalu kamu periksa dan finalisasi."
    />
  );
  if (courses.length === 0) {
    return (
      <>
        {header}
        <Card>
          <EmptyState title="Belum ada kelas" description="Kamu belum punya kelas yang diampu di semester ini." />
        </Card>
      </>
    );
  }

  const selectedId = courses.find((c) => c.id === kelas)?.id ?? courses[0].id;
  const course = (await getTeacherCourse(selectedId, user.teacherId))!;
  const { weights, students, finalized } = await getGradebook(course);
  const computed = students.map((s) => s.grade.final).filter((v) => v !== null);
  const average = computed.length ? computed.reduce((a, b) => a + b, 0) / computed.length : null;
  const passed = computed.filter((v) => v >= course.passingScore).length;
  const finalCount = students.filter((s) => s.final?.status === "FINALIZED").length;
  const pending = students.reduce((sum, s) => sum + COMPONENTS.reduce((n, c) => n + s.grade.components[c.key].pending, 0), 0);
  const editable = course.semester.status !== "ARCHIVED";

  return (
    <>
      {header}
      <div className="mb-6">
        <FilterChips
          label="Pilih kelas"
          surface="white"
          chips={courses.map((c) => ({ key: c.id, label: `${c.subject.name} · ${c.classGroup.name}`, href: `/guru/nilai?kelas=${c.id}`, active: c.id === course.id }))}
        />
      </div>

      <div className="mb-6 grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        <StatTile label="Rata-rata kelas" value={average === null ? "-" : formatDecimal(average)} icon={Award} tone="lime" hint="Dari hitungan bobot" />
        <StatTile label="Tuntas" value={passed} suffix={`/ ${students.length}`} icon={Users} tone="violet" hint={`KKTP ${course.passingScore}`} />
        <StatTile label="Belum dinilai" value={pending} icon={Scale} tone="peach" hint="Tugas dan uraian yang menunggu" />
        <StatTile label="Sudah final" value={finalCount} suffix={`/ ${students.length}`} icon={CheckCheck} tone="periwinkle" hint={finalized ? "Terlihat oleh siswa" : "Belum terlihat siswa"} />
      </div>

      {pending > 0 && editable && (
        <Alert kind="info" className="mb-6">
          Masih ada {pending} pekerjaan yang belum dinilai. Hitungan nilai akhir belum memasukkannya, jadi nilai bisa berubah setelah semuanya dinilai.
        </Alert>
      )}

      <Card padding="none">
        <div className="flex flex-wrap items-start justify-between gap-3 px-5 pt-5 sm:px-6 sm:pt-6">
          <CardHeader
            title={`${course.subject.name} ${course.classGroup.name}`}
            description={`Bobot dari kurikulum: ${COMPONENTS.map((c) => `${c.label} ${weights[c.weight]}%`).join(", ")}. Komponen yang belum ada isinya tidak ikut dihitung.`}
            className="mb-2"
          />
          <a
            href={`/api/nilai/${course.id}`}
            className={buttonStyles({ variant: "outline", size: "sm" })}
          >
            <Download className="size-4" aria-hidden />
            Unduh CSV
          </a>
        </div>
        <FinalGradeForm
          key={course.id}
          courseId={course.id}
          kktp={course.passingScore}
          finalized={finalized}
          disabled={!editable}
          rows={students.map((s) => ({
            studentId: s.id,
            name: s.name,
            nis: s.nis,
            computed: s.grade.final,
            saved: s.final ? { score: s.final.score, description: s.final.description } : null,
            defaultDescription: s.grade.final === null ? "" : PREDICATE_TEXT[predicate(s.grade.final, course.passingScore)],
            components: COMPONENTS.map((c) => {
              const part = s.grade.components[c.key];
              return {
                label: c.key === "kuis" ? "Kuis" : c.label,
                value: part.average,
                note: part.pending ? `${part.pending} belum dinilai` : part.missing ? `${part.missing} kosong` : null,
              };
            }),
          }))}
        />
      </Card>
    </>
  );
}
