import "server-only";
import type { Prisma } from "@/generated/prisma/client";
import { getActiveSemester } from "@/lib/data/period";
import { getStudentCourses } from "@/lib/courses/student";
import { prisma } from "@/lib/prisma";

export type FeedRole = "SISWA" | "GURU" | "KEPALA_SEKOLAH";
export type FeedFilter = "semua" | "sekolah" | "kelas";

/** Kelas yang relevan untuk pembaca: kelas yang diikuti siswa atau diampu guru di semester aktif */
export async function feedCourseIds(role: FeedRole, user: { studentId: string | null; teacherId: string | null }) {
  if (role === "SISWA" && user.studentId) return (await getStudentCourses(user.studentId)).courses.map((c) => c.id);
  if (role === "GURU" && user.teacherId) {
    const semester = await getActiveSemester();
    const courses = await prisma.course.findMany({ where: { teacherId: user.teacherId, semesterId: semester?.id ?? "", isArchived: false }, select: { id: true } });
    return courses.map((c) => c.id);
  }
  return [];
}

export async function getAnnouncementFeed(role: FeedRole, courseIds: string[], filter: FeedFilter) {
  const school: Prisma.AnnouncementWhereInput =
    role === "KEPALA_SEKOLAH" ? { scope: "SCHOOL" } : { scope: "SCHOOL", OR: [{ audienceRoles: { isEmpty: true } }, { audienceRoles: { has: role } }] };
  const course: Prisma.AnnouncementWhereInput = { scope: "COURSE", courseId: { in: courseIds } };
  const where: Prisma.AnnouncementWhereInput = filter === "sekolah" ? school : filter === "kelas" ? course : { OR: [school, course] };
  return prisma.announcement.findMany({
    where: { AND: [where, { publishedAt: { lte: new Date() } }] },
    orderBy: [{ isPinned: "desc" }, { publishedAt: "desc" }],
    take: 60,
    select: {
      id: true,
      title: true,
      content: true,
      scope: true,
      isPinned: true,
      publishedAt: true,
      updatedAt: true,
      audienceRoles: true,
      authorId: true,
      courseId: true,
      author: { select: { name: true } },
      course: { select: { subject: { select: { name: true } }, classGroup: { select: { name: true } } } },
    },
  });
}

export type FeedItem = Awaited<ReturnType<typeof getAnnouncementFeed>>[number];
