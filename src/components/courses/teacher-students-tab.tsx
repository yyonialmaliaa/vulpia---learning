import { Avatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Card, CardHeader } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { Meter } from "@/components/ui/meter";
import { ACTIVITY_ALERT, getCourseStudentActivity, summarizeActivity } from "@/lib/data/activity";
import { getCourseStudentScores } from "@/lib/data/scores";
import { prisma } from "@/lib/prisma";
import { formatDecimal, formatPercent, percent } from "@/lib/utils";

type TabCourse = { id: string; teacherId: string; classGroupId: string; passingScore: number; classGroup: { academicYearId: string }; semester: { id: string } };

export async function TeacherStudentsTab({ course }: { course: TabCourse }) {
  const [enrollments, materials, completed, activity, scores] = await Promise.all([
    prisma.classEnrollment.findMany({
      where: { classGroupId: course.classGroupId, academicYearId: course.classGroup.academicYearId },
      orderBy: { student: { user: { name: "asc" } } },
      select: { student: { select: { id: true, status: true, user: { select: { name: true, nomorInduk: true } } } } },
    }),
    prisma.material.count({ where: { courseId: course.id, status: "PUBLISHED" } }),
    prisma.materialProgress.groupBy({
      by: ["studentId"],
      where: { completedAt: { not: null }, material: { courseId: course.id, status: "PUBLISHED" } },
      _count: { _all: true },
    }),
    getCourseStudentActivity(course.semester.id, { teacherId: course.teacherId }),
    getCourseStudentScores(course.semester.id, { teacherId: course.teacherId }),
  ]);
  const doneBy = new Map(completed.map((c) => [c.studentId, c._count._all]));
  const activityBy = new Map(activity.filter((a) => a.courseId === course.id).map((a) => [a.studentId, summarizeActivity([a])]));
  const scoreBy = new Map(scores.filter((s) => s.courseId === course.id).map((s) => [s.studentId, s.average]));

  return (
    <Card>
      <CardHeader title="Peserta kelas" description="Siswa ikut otomatis sesuai rombel. Progres dihitung dari materi yang sudah terbit." />
      {enrollments.length === 0 ? (
        <EmptyState title="Belum ada siswa di rombel ini" />
      ) : (
        <>
          <ul className="divide-y divide-line md:hidden">
            {enrollments.map(({ student }) => {
              const done = doneBy.get(student.id) ?? 0;
              const act = activityBy.get(student.id);
              const average = scoreBy.get(student.id);
              return (
                <li key={student.id} className="py-3">
                  <div className="flex items-center gap-3">
                    <Avatar name={student.user.name} size="sm" />
                    <span className="min-w-0 flex-1">
                      <span className="block font-semibold wrap-break-word">{student.user.name}</span>
                      <span className="block text-xs text-ink-muted">NIS {student.user.nomorInduk ?? "-"}</span>
                    </span>
                    {student.status !== "AKTIF" && <Badge tone="slate">Tidak aktif</Badge>}
                  </div>
                  <div className="mt-2 flex items-center gap-2 text-xs">
                    <span className="text-ink-muted">Materi</span>
                    <Meter value={percent(done, materials)} label={`Materi selesai ${student.user.name}`} size="sm" className="max-w-28 flex-1" />
                    <span className="tabular-nums">
                      {done}/{materials}
                    </span>
                  </div>
                  <div className="mt-1.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs">
                    <span className="flex items-center gap-1.5">
                      <span className="text-ink-muted">Keaktifan</span>
                      {act?.rate == null ? "-" : <Badge tone={act.rate < ACTIVITY_ALERT ? "peach" : "lime"}>{formatPercent(Math.round(act.rate))}</Badge>}
                    </span>
                    <span>
                      <span className="text-ink-muted">Rata-rata </span>
                      <span className={`font-semibold tabular-nums ${average !== undefined && average < course.passingScore ? "text-tertiary-800" : ""}`}>
                        {average !== undefined ? formatDecimal(Math.round(average * 10) / 10) : "-"}
                      </span>
                    </span>
                  </div>
                </li>
              );
            })}
          </ul>
        <div className="hidden md:block">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-[11px] text-ink-muted">
                <th scope="col" className="pr-4 pb-3 font-bold">Siswa</th>
                <th scope="col" className="pr-4 pb-3 font-bold">Materi selesai</th>
                <th scope="col" className="pr-4 pb-3 font-bold">Keaktifan</th>
                <th scope="col" className="pb-3 text-right font-bold">Rata-rata</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {enrollments.map(({ student }) => {
                const done = doneBy.get(student.id) ?? 0;
                const act = activityBy.get(student.id);
                const average = scoreBy.get(student.id);
                return (
                  <tr key={student.id}>
                    <th scope="row" className="py-3 pr-4 text-left font-normal">
                      <span className="flex items-center gap-3">
                        <Avatar name={student.user.name} size="sm" />
                        <span className="min-w-0">
                          <span className="block wrap-break-word font-semibold">{student.user.name}</span>
                          <span className="block text-xs text-ink-muted">NIS {student.user.nomorInduk ?? "-"}</span>
                        </span>
                        {student.status !== "AKTIF" && <Badge tone="slate">Tidak aktif</Badge>}
                      </span>
                    </th>
                    <td className="py-3 pr-4">
                      <div className="flex items-center gap-2">
                        <Meter value={percent(done, materials)} label={`Materi selesai ${student.user.name}`} size="sm" className="max-w-28" />
                        <span className="text-xs tabular-nums">
                          {done}/{materials}
                        </span>
                      </div>
                    </td>
                    <td className="py-3 pr-4">
                      {act?.rate == null ? (
                        <span className="text-xs text-ink-muted">-</span>
                      ) : (
                        <Badge tone={act.rate < ACTIVITY_ALERT ? "peach" : "lime"}>{formatPercent(Math.round(act.rate))}</Badge>
                      )}
                    </td>
                    <td className={`py-3 text-right font-semibold tabular-nums ${average !== undefined && average < course.passingScore ? "text-tertiary-800" : ""}`}>
                      {average !== undefined ? formatDecimal(Math.round(average * 10) / 10) : "-"}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        </>
      )}
    </Card>
  );
}
