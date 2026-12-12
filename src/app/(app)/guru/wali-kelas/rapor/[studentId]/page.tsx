import { ArrowLeft } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { PrintButton } from "@/components/ui/print-button";
import { requireTeacher } from "@/lib/auth/dal";
import { getCourseStudentActivity, summarizeActivity } from "@/lib/data/activity";
import { getActiveSemester } from "@/lib/data/period";
import { formatDate } from "@/lib/datetime";
import { prisma } from "@/lib/prisma";
import { getSetting } from "@/lib/settings";
import { formatDecimal, formatPercent } from "@/lib/utils";

export const metadata: Metadata = { title: "Rapor" };

export default async function ReportCardPage({ params }: PageProps<"/guru/wali-kelas/rapor/[studentId]">) {
  const user = await requireTeacher();
  const { studentId } = await params;
  const semester = await getActiveSemester();
  if (!semester) notFound();
  const enrollment = await prisma.classEnrollment.findFirst({
    where: { studentId, academicYearId: semester.academicYearId, classGroup: { homeroomTeacherId: user.teacherId } },
    select: {
      classGroup: { select: { id: true, name: true, homeroomTeacher: { select: { user: { select: { name: true, nomorInduk: true } } } } } },
      student: { select: { nisn: true, user: { select: { name: true, nomorInduk: true } } } },
    },
  });
  if (!enrollment) notFound();
  const { classGroup, student } = enrollment;

  const [school, courses, activity, principal] = await Promise.all([
    getSetting("school.profile"),
    prisma.course.findMany({
      where: { classGroupId: classGroup.id, semesterId: semester.id, isArchived: false },
      orderBy: { subject: { name: "asc" } },
      select: {
        id: true,
        passingScore: true,
        subject: { select: { name: true } },
        finalGrades: { where: { studentId }, select: { score: true, predicate: true, description: true, status: true } },
      },
    }),
    getCourseStudentActivity(semester.id, { studentId }),
    prisma.user.findFirst({ where: { roles: { has: "KEPALA_SEKOLAH" }, isActive: true }, orderBy: { createdAt: "asc" }, select: { name: true, nomorInduk: true } }),
  ]);
  const courseIds = new Set(courses.map((c) => c.id));
  const summary = summarizeActivity(activity.filter((a) => courseIds.has(a.courseId)));
  const missing = courses.filter((c) => c.finalGrades[0]?.status !== "FINALIZED").length;
  const semesterName = `${semester.type === "GANJIL" ? "Ganjil" : "Genap"}`;

  return (
    <>
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3 print:hidden">
        <Link href={`/guru/wali-kelas?rombel=${classGroup.id}`} className="inline-flex items-center gap-1 text-sm font-semibold text-primary-600 hover:text-primary-700">
          <ArrowLeft className="size-4" aria-hidden />
          Wali Kelas {classGroup.name}
        </Link>
        <PrintButton label="Cetak rapor" />
      </div>
      {missing > 0 && (
        <p className="mb-5 rounded-xl bg-amber-50 px-4 py-3 text-sm text-amber-900 ring-1 ring-amber-200 print:hidden">
          {missing} mapel belum punya nilai akhir final. Rapor sebaiknya dicetak setelah semua mapel difinalisasi.
        </p>
      )}

      <article className="mx-auto max-w-3xl rounded-2xl bg-white p-6 shadow-card sm:p-10 print:max-w-none print:rounded-none print:p-0 print:shadow-none">
        <header className="border-b-2 border-ink pb-4 text-center">
          <p className="font-display text-lg font-bold">{school.name}</p>
          {school.address && <p className="text-sm text-ink-soft">{school.address}</p>}
          <h1 className="mt-4 font-display text-xl font-extrabold">Laporan Hasil Belajar</h1>
        </header>

        <dl className="mt-5 grid grid-cols-[8rem_minmax(0,1fr)] gap-x-4 gap-y-1 text-sm sm:grid-cols-[8rem_minmax(0,1fr)_7rem_minmax(0,1fr)]">
          <dt className="text-ink-soft">Nama</dt>
          <dd className="font-semibold">{student.user.name}</dd>
          <dt className="text-ink-soft">Rombel</dt>
          <dd className="font-semibold">{classGroup.name}</dd>
          <dt className="text-ink-soft">NIS / NISN</dt>
          <dd className="font-semibold">
            {student.user.nomorInduk ?? "-"} / {student.nisn ?? "-"}
          </dd>
          <dt className="text-ink-soft">Semester</dt>
          <dd className="font-semibold">
            {semesterName}, {semester.academicYear.name}
          </dd>
        </dl>

        <table className="mt-6 w-full border-collapse text-sm">
          <thead>
            <tr className="border-y border-ink text-left">
              <th className="w-10 py-2 pr-2 font-semibold">No</th>
              <th className="py-2 pr-3 font-semibold">Mata pelajaran</th>
              <th className="w-16 py-2 pr-3 text-right font-semibold">Nilai</th>
              <th className="w-16 py-2 pr-3 text-center font-semibold">Predikat</th>
              <th className="py-2 font-semibold">Capaian kompetensi</th>
            </tr>
          </thead>
          <tbody>
            {courses.map((c, i) => {
              const grade = c.finalGrades[0];
              const final = grade?.status === "FINALIZED";
              return (
                <tr key={c.id} className="border-b border-line align-top">
                  <td className="py-2 pr-2 tabular-nums">{i + 1}</td>
                  <td className="py-2 pr-3 font-medium">{c.subject.name}</td>
                  <td className="py-2 pr-3 text-right tabular-nums">{final ? formatDecimal(grade.score) : "-"}</td>
                  <td className="py-2 pr-3 text-center">{final ? grade.predicate : "-"}</td>
                  <td className="py-2 text-ink-soft">{final ? grade.description : <span className="italic">Belum difinalisasi guru</span>}</td>
                </tr>
              );
            })}
          </tbody>
        </table>

        <section className="mt-6 text-sm">
          <h2 className="font-semibold">Keaktifan belajar</h2>
          <p className="mt-1 text-ink-soft">
            {summary.due === 0
              ? "Belum ada tugas atau kuis yang tenggatnya lewat."
              : `${formatPercent(Math.round(summary.rate ?? 0))} tugas dan kuis dikerjakan tepat waktu (${summary.onTime} dari ${summary.due}), ${summary.late} terlambat, ${summary.missed} tidak dikerjakan.`}
          </p>
        </section>

        <footer className="mt-10 grid grid-cols-2 gap-8 text-center text-sm break-inside-avoid">
          <div>
            <p>Kepala Sekolah</p>
            <p className="mt-16 font-semibold underline underline-offset-4">{principal?.name ?? ""}</p>
            {principal?.nomorInduk && <p className="text-ink-soft">NIP {principal.nomorInduk}</p>}
          </div>
          <div>
            <p>{formatDate(new Date())}</p>
            <p>Wali Kelas</p>
            <p className="mt-11 font-semibold underline underline-offset-4">{classGroup.homeroomTeacher?.user.name ?? user.name}</p>
            {classGroup.homeroomTeacher?.user.nomorInduk && <p className="text-ink-soft">NIP {classGroup.homeroomTeacher.user.nomorInduk}</p>}
          </div>
        </footer>
      </article>
    </>
  );
}
