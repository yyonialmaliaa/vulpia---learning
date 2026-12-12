"use server";

import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import { writeAudit } from "@/lib/audit";
import { requireRole } from "@/lib/auth/dal";
import { semesterLabel } from "@/lib/data/period";
import { prisma } from "@/lib/prisma";

export type AssignState = { error?: string; message?: string } | undefined;

async function openSemester(semesterId: string) {
  const semester = await prisma.semester.findUnique({
    where: { id: semesterId },
    select: { id: true, type: true, status: true, startDate: true, academicYearId: true, academicYear: { select: { name: true, curriculumId: true } } },
  });
  return semester && semester.status !== "ARCHIVED" ? semester : null;
}

export async function assignTeacher(_: AssignState, formData: FormData): Promise<AssignState> {
  const user = await requireRole("KURIKULUM");
  const semester = await openSemester(String(formData.get("semesterId") ?? ""));
  if (!semester) return { error: "Semester tidak ditemukan atau sudah diarsipkan." };
  const classGroupId = String(formData.get("classGroupId") ?? "");
  const subjectId = String(formData.get("subjectId") ?? "");
  const teacherId = String(formData.get("teacherId") ?? "");

  const [group, subject, teacher, course] = await Promise.all([
    prisma.classGroup.findFirst({ where: { id: classGroupId, academicYearId: semester.academicYearId }, select: { id: true, name: true, gradeLevel: true, majorId: true } }),
    prisma.subject.findUnique({ where: { id: subjectId }, select: { id: true, name: true, isActive: true } }),
    teacherId
      ? prisma.teacher.findFirst({ where: { id: teacherId, user: { isActive: true } }, select: { id: true, userId: true, user: { select: { name: true } } } })
      : null,
    prisma.course.findUnique({
      where: { semesterId_classGroupId_subjectId: { semesterId: semester.id, classGroupId, subjectId } },
      select: {
        id: true,
        teacherId: true,
        teacher: { select: { user: { select: { name: true } } } },
        _count: { select: { materials: true, assignments: true, assessments: true, scheduleSlots: true } },
      },
    }),
  ]);
  if (!group || !subject) return { error: "Rombel atau mapel tidak ditemukan." };
  if (teacherId && !teacher) return { error: "Guru tidak ditemukan atau akunnya nonaktif." };
  const where = `${subject.name} ${group.name}`;

  if (!teacher) {
    if (!course) return {};
    const used = course._count;
    if (used.materials + used.assignments + used.assessments > 0) {
      return { error: "Kelas ini sudah punya materi atau tugas, jadi tidak bisa dikosongkan. Ganti gurunya saja." };
    }
    if (used.scheduleSlots > 0) return { error: "Kelas ini sudah masuk jadwal. Hapus jadwalnya dulu di menu Jadwal." };
    await prisma.course.delete({ where: { id: course.id } });
    await writeAudit({ actorId: user.id, actorRole: "KURIKULUM", action: "course.unassign", entityType: "Course", entityId: course.id, summary: `Menghapus penugasan ${where}` });
    refresh();
    return { message: "Penugasan dihapus." };
  }

  if (course?.teacherId === teacher.id) return {};
  const label = semesterLabel({ type: semester.type, academicYear: semester.academicYear });

  if (course) {
    await prisma.course.update({ where: { id: course.id }, data: { teacherId: teacher.id } });
    await writeAudit({
      actorId: user.id,
      actorRole: "KURIKULUM",
      action: "course.reassign",
      entityType: "Course",
      entityId: course.id,
      summary: `Mengganti guru ${where} dari ${course.teacher.user.name} ke ${teacher.user.name}`,
    });
  } else {
    if (!subject.isActive) return { error: "Mapel ini nonaktif, aktifkan dulu di menu Mata Pelajaran." };
    const item = await prisma.curriculumSubject.findFirst({
      where: {
        curriculumId: semester.academicYear.curriculumId ?? "",
        subjectId,
        gradeLevel: group.gradeLevel,
        OR: [{ majorId: null }, { majorId: group.majorId }],
      },
      select: { passingScore: true },
    });
    const created = await prisma.course.create({
      data: { semesterId: semester.id, classGroupId, subjectId, teacherId: teacher.id, passingScore: item?.passingScore ?? 75 },
      select: { id: true },
    });
    await writeAudit({
      actorId: user.id,
      actorRole: "KURIKULUM",
      action: "course.assign",
      entityType: "Course",
      entityId: created.id,
      summary: `Menugaskan ${teacher.user.name} mengajar ${where}`,
    });
  }
  await prisma.notification.create({
    data: {
      userId: teacher.userId,
      type: "SYSTEM",
      title: `Penugasan mengajar: ${where}`,
      body: `Kamu ditugaskan mengajar ${where} untuk ${label}.`,
      link: "/guru/kelas",
    },
  });
  refresh();
  return { message: `Tersimpan, ${teacher.user.name} mengajar ${where}.` };
}

export async function copyAssignments(_: AssignState, formData: FormData): Promise<AssignState> {
  const user = await requireRole("KURIKULUM");
  const target = await openSemester(String(formData.get("semesterId") ?? ""));
  if (!target) return { error: "Semester tidak ditemukan atau sudah diarsipkan." };

  const source = await prisma.semester.findFirst({
    where: { academicYearId: target.academicYearId, startDate: { lt: target.startDate } },
    orderBy: { startDate: "desc" },
    select: { id: true, type: true, academicYear: { select: { name: true } } },
  });
  if (!source) return { error: "Tidak ada semester sebelumnya di tahun ajaran ini." };

  const [sourceCourses, existing] = await Promise.all([
    prisma.course.findMany({
      where: { semesterId: source.id, isArchived: false, subject: { isActive: true }, teacher: { user: { isActive: true } } },
      select: { classGroupId: true, subjectId: true, teacherId: true, passingScore: true, description: true },
    }),
    prisma.course.findMany({ where: { semesterId: target.id }, select: { classGroupId: true, subjectId: true } }),
  ]);
  const taken = new Set(existing.map((c) => `${c.classGroupId}:${c.subjectId}`));
  const rows = sourceCourses.filter((c) => !taken.has(`${c.classGroupId}:${c.subjectId}`)).map((c) => ({ ...c, semesterId: target.id }));
  if (rows.length === 0) return { message: "Semua penugasan sudah ada, tidak ada yang perlu disalin." };

  await prisma.course.createMany({ data: rows, skipDuplicates: true });
  await writeAudit({
    actorId: user.id,
    actorRole: "KURIKULUM",
    action: "course.copy",
    entityType: "Semester",
    entityId: target.id,
    summary: `Menyalin ${rows.length} penugasan dari ${semesterLabel(source)} ke ${semesterLabel({ type: target.type, academicYear: target.academicYear })}`,
  });
  redirect(`/kurikulum/penugasan?semester=${target.id}&disalin=${rows.length}`);
}
