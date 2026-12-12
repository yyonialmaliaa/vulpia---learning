import { getCurrentUser } from "@/lib/auth/dal";
import { toCsv } from "@/lib/csv";
import { getTeacherCourse } from "@/lib/courses/access";
import { COMPONENTS, getGradebook } from "@/lib/grades";
import { prisma } from "@/lib/prisma";

/** Rekap nilai satu kelas dalam CSV untuk diisikan ke rapor */
export async function GET(_: Request, ctx: RouteContext<"/api/nilai/[courseId]">) {
  const user = await getCurrentUser();
  if (!user) return new Response("Silakan masuk dulu.", { status: 401 });
  const { courseId } = await ctx.params;
  const oversight = user.roles.includes("KURIKULUM") || user.roles.includes("KEPALA_SEKOLAH");
  const course = oversight
    ? await prisma.course.findUnique({
        where: { id: courseId },
        select: { id: true, classGroupId: true, passingScore: true, subject: { select: { name: true } }, classGroup: { select: { name: true, academicYearId: true } } },
      })
    : user.teacherId
      ? await getTeacherCourse(courseId, user.teacherId)
      : null;
  if (!course) return new Response("Kelas tidak ditemukan.", { status: 404 });

  const { students } = await getGradebook(course);
  const header = ["NIS", "Nama", ...COMPONENTS.map((c) => c.label), "Hitungan", "Nilai akhir", "Predikat", "Status", "Deskripsi"];
  const lines = students.map((s) => [
    s.nis,
    s.name,
    ...COMPONENTS.map((c) => s.grade.components[c.key].average),
    s.grade.final,
    s.final?.score,
    s.final?.predicate,
    s.final ? (s.final.status === "FINALIZED" ? "Final" : "Draf") : "",
    s.final?.description,
  ]);
  const csv = toCsv(header, lines);
  const name = `nilai-${course.subject.name}-${course.classGroup.name}`.toLowerCase().replace(/[^a-z0-9]+/g, "-");
  return new Response(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${name}.csv"`,
      "Cache-Control": "private, no-store",
    },
  });
}
