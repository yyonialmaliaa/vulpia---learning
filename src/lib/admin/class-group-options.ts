import "server-only";
import { prisma } from "@/lib/prisma";

/** Pilihan jurusan, guru, dan nama rombel yang sudah ada untuk form rombel */
export async function classGroupFormOptions(academicYearId: string) {
  const [majors, teachers, names] = await Promise.all([
    prisma.major.findMany({ where: { isActive: true }, orderBy: { code: "asc" }, select: { id: true, code: true, name: true } }),
    prisma.teacher.findMany({ where: { user: { isActive: true } }, orderBy: { user: { name: "asc" } }, select: { id: true, user: { select: { name: true } } } }),
    prisma.classGroup.findMany({ where: { academicYearId }, select: { name: true } }),
  ]);
  return {
    majors: majors.map((m) => ({ id: m.id, code: m.code, label: m.name })),
    teachers: teachers.map((t) => ({ id: t.id, label: t.user.name })),
    existingNames: names.map((n) => n.name),
  };
}
