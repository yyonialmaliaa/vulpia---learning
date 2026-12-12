import { ArrowLeft, ArrowRight } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { TeacherProfileForm } from "@/components/admin/teacher-form";
import { Avatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Card, CardHeader } from "@/components/ui/card";
import { accountStatus } from "@/lib/admin/users";
import { requireRole } from "@/lib/auth/dal";
import { ROLE_META, sortRoles } from "@/lib/auth/roles";
import { getActiveSemester, semesterLabel } from "@/lib/data/period";
import { prisma } from "@/lib/prisma";

export async function generateMetadata({ params }: PageProps<"/admin/guru/[id]">): Promise<Metadata> {
  const { id } = await params;
  const teacher = await prisma.teacher.findUnique({ where: { id }, select: { user: { select: { name: true } } } });
  return { title: teacher?.user.name ?? "Data Guru" };
}

export default async function TeacherDetailPage({ params }: PageProps<"/admin/guru/[id]">) {
  await requireRole("ADMIN");
  const { id } = await params;
  const semester = await getActiveSemester();
  const teacher = await prisma.teacher.findUnique({
    where: { id },
    select: {
      id: true,
      nuptk: true,
      position: true,
      employmentStatus: true,
      user: { select: { id: true, name: true, nomorInduk: true, username: true, roles: true, isActive: true, mustChangePassword: true, lastLoginAt: true } },
      courses: {
        where: { semesterId: semester?.id ?? "" },
        orderBy: [{ classGroup: { name: "asc" } }, { subject: { name: "asc" } }],
        select: { id: true, subject: { select: { name: true } }, classGroup: { select: { name: true } }, _count: { select: { scheduleSlots: true } } },
      },
      homeroomClasses: { where: { academicYearId: semester?.academicYearId ?? "" }, select: { id: true, name: true, _count: { select: { enrollments: true } } } },
    },
  });
  if (!teacher) notFound();
  const account = accountStatus(teacher.user);

  return (
    <>
      <Link href="/admin/guru" className="mb-3 inline-flex items-center gap-1 text-sm font-semibold text-primary-600 hover:text-primary-700">
        <ArrowLeft className="size-4" aria-hidden />
        Data Guru
      </Link>
      <div className="mb-6 flex items-center gap-4">
        <Avatar name={teacher.user.name} size="lg" className="ring-4 ring-white" />
        <div className="min-w-0">
          <h1 className="font-display text-2xl font-extrabold tracking-tight sm:text-3xl">{teacher.user.name}</h1>
          <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
            {sortRoles(teacher.user.roles).map((role) => (
              <Badge key={role} tone="violet">
                {ROLE_META[role].label}
              </Badge>
            ))}
            {teacher.employmentStatus && <Badge tone="outline">{teacher.employmentStatus}</Badge>}
          </div>
        </div>
      </div>

      <div className="grid gap-6 xl:grid-cols-12">
        <Card className="min-w-0 xl:col-span-7 xl:self-start">
          <CardHeader title="Data kepegawaian" description="NIP dan nama diubah lewat menu Pengguna." />
          <TeacherProfileForm teacherId={teacher.id} defaults={{ nuptk: teacher.nuptk ?? "", position: teacher.position ?? "", employmentStatus: teacher.employmentStatus ?? "" }} />
        </Card>

        <div className="min-w-0 space-y-6 xl:col-span-5">
          <Card>
            <CardHeader title="Akun" />
            <Link href={`/admin/pengguna/${teacher.user.id}`} className="group flex items-center gap-3 rounded-2xl bg-canvas p-3.5 transition hover:bg-primary-50">
              <span className="min-w-0 flex-1">
                <span className="block wrap-break-word text-sm font-semibold">Username {teacher.user.username}</span>
                <span className="block wrap-break-word text-xs text-ink-muted">NIP {teacher.user.nomorInduk ?? "-"}</span>
              </span>
              <Badge tone={account.tone}>{account.label}</Badge>
              <ArrowRight className="size-4 shrink-0 text-primary-600 transition group-hover:translate-x-0.5" aria-hidden />
            </Link>
          </Card>

          <Card>
            <CardHeader title="Kelas diampu" description={semester ? semesterLabel(semester) : "Belum ada semester aktif"} />
            {teacher.courses.length === 0 ? (
              <p className="text-sm text-ink-muted">Belum ada penugasan di semester ini.</p>
            ) : (
              <ul className="divide-y divide-line">
                {teacher.courses.map((course) => (
                  <li key={course.id} className="flex items-center justify-between gap-3 py-2.5 text-sm">
                    <span className="min-w-0">
                      <span className="block wrap-break-word font-semibold">{course.subject.name}</span>
                      <span className="block text-xs text-ink-muted">{course.classGroup.name}</span>
                    </span>
                    <span className="shrink-0 text-xs text-ink-soft">{course._count.scheduleSlots} jadwal per pekan</span>
                  </li>
                ))}
              </ul>
            )}
            {teacher.homeroomClasses.length > 0 && (
              <p className="mt-4 rounded-2xl bg-primary-50 px-3.5 py-2.5 text-sm text-primary-800">
                Wali kelas {teacher.homeroomClasses.map((c) => `${c.name} (${c._count.enrollments} siswa)`).join(", ")}
              </p>
            )}
          </Card>
        </div>
      </div>
    </>
  );
}
