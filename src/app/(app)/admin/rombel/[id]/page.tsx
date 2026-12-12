import { ArrowLeft } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ClassGroupForm } from "@/components/admin/class-group-form";
import { AddStudents, DeleteClassGroup, MemberActions } from "@/components/admin/member-controls";
import { Alert } from "@/components/ui/alert";
import { Avatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Card, CardHeader } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { classGroupFormOptions } from "@/lib/admin/class-group-options";
import { GRADE_LABEL } from "@/lib/admin/class-groups";
import { requireRole } from "@/lib/auth/dal";
import { PERIOD_STATUS, STUDENT_STATUS } from "@/lib/labels";
import { prisma } from "@/lib/prisma";

export async function generateMetadata({ params }: PageProps<"/admin/rombel/[id]">): Promise<Metadata> {
  const { id } = await params;
  const group = await prisma.classGroup.findUnique({ where: { id }, select: { name: true } });
  return { title: group?.name ?? "Rombel" };
}

export default async function ClassGroupDetailPage({ params, searchParams }: PageProps<"/admin/rombel/[id]">) {
  await requireRole("ADMIN");
  const { id } = await params;
  const { baru } = await searchParams;

  const group = await prisma.classGroup.findUnique({
    where: { id },
    select: {
      id: true,
      name: true,
      gradeLevel: true,
      room: true,
      majorId: true,
      homeroomTeacherId: true,
      major: { select: { code: true, name: true } },
      homeroomTeacher: { select: { user: { select: { name: true } } } },
      academicYear: { select: { id: true, name: true, status: true, startDate: true } },
      _count: { select: { courses: true } },
      enrollments: {
        orderBy: { student: { user: { name: "asc" } } },
        select: { id: true, student: { select: { id: true, status: true, user: { select: { name: true, nomorInduk: true } } } } },
      },
    },
  });
  if (!group) notFound();
  const year = group.academicYear;
  const readOnly = year.status === "ARCHIVED";

  const [destinations, previousYear, options] = await Promise.all([
    prisma.classGroup.findMany({
      where: { academicYearId: year.id, id: { not: group.id } },
      orderBy: [{ gradeLevel: "asc" }, { name: "asc" }],
      select: { id: true, name: true },
    }),
    prisma.academicYear.findFirst({ where: { startDate: { lt: year.startDate } }, orderBy: { startDate: "desc" }, select: { id: true } }),
    readOnly ? null : classGroupFormOptions(year.id),
  ]);
  const candidates = readOnly
    ? []
    : await prisma.student.findMany({
        where: { status: "AKTIF", user: { isActive: true }, enrollments: { none: { academicYearId: year.id } } },
        orderBy: { user: { name: "asc" } },
        select: {
          id: true,
          entryYear: true,
          user: { select: { name: true, nomorInduk: true } },
          enrollments: { where: { academicYearId: previousYear?.id ?? "" }, select: { classGroup: { select: { name: true } } } },
        },
      });

  return (
    <>
      <Link href={`/admin/rombel?tahun=${year.id}`} className="mb-3 inline-flex items-center gap-1 text-sm font-semibold text-primary-600 hover:text-primary-700">
        <ArrowLeft className="size-4" aria-hidden />
        Kelas & Rombel
      </Link>

      <div className="mb-6">
        <h1 className="font-display text-2xl font-extrabold tracking-tight sm:text-3xl">{group.name}</h1>
        <div className="mt-2 flex flex-wrap items-center gap-1.5">
          <Badge tone="violet">Kelas {GRADE_LABEL[group.gradeLevel]}</Badge>
          {group.major && <Badge tone="outline">{group.major.name}</Badge>}
          <Badge tone={PERIOD_STATUS[year.status].tone}>
            {year.name} · {PERIOD_STATUS[year.status].label}
          </Badge>
        </div>
        <p className="mt-2 text-sm text-ink-soft">
          Wali kelas {group.homeroomTeacher?.user.name ?? "belum ditentukan"}
          {group.room && ` · ${group.room}`} · {group._count.courses} kelas mapel
        </p>
      </div>

      {baru === "1" && (
        <Alert kind="success" className="mb-6">
          Rombel {group.name} sudah dibuat. Tambahkan siswanya lewat bagian Tambah siswa.
        </Alert>
      )}

      <div className="grid gap-6 xl:grid-cols-12">
        <div className="min-w-0 xl:col-span-7">
          <Card>
            <CardHeader title="Anggota rombel" description={`${group.enrollments.length} siswa`} />
            {group.enrollments.length === 0 ? (
              <EmptyState title="Belum ada siswa" description={readOnly ? undefined : "Tambahkan siswa dari bagian di bawah."} />
            ) : (
              <ul className="divide-y divide-line">
                {group.enrollments.map((enrollment) => {
                  const student = enrollment.student;
                  return (
                    <li key={enrollment.id} className="flex flex-wrap items-center gap-3 py-3">
                      <Avatar name={student.user.name} size="sm" />
                      <span className="min-w-0 flex-1">
                        <span className="block wrap-break-word text-sm font-semibold">{student.user.name}</span>
                        <span className="block text-xs text-ink-muted">NIS {student.user.nomorInduk ?? "-"}</span>
                      </span>
                      {student.status !== "AKTIF" && <Badge tone={STUDENT_STATUS[student.status].tone}>{STUDENT_STATUS[student.status].label}</Badge>}
                      {!readOnly && <MemberActions enrollmentId={enrollment.id} studentName={student.user.name} destinations={destinations} />}
                    </li>
                  );
                })}
              </ul>
            )}
          </Card>

        </div>

        {options && (
          <div className="min-w-0 space-y-6 xl:col-span-5">
            <Card>
              <CardHeader
                title="Tambah siswa"
                description="Siswa aktif yang belum punya rombel di tahun ajaran ini. Cari dengan nama rombel tahun lalu untuk kenaikan kelas."
              />
              <AddStudents
                classGroupId={group.id}
                className={group.name}
                candidates={candidates.map((c) => ({
                  id: c.id,
                  name: c.user.name,
                  nis: c.user.nomorInduk,
                  previousClass: c.enrollments[0]?.classGroup.name ?? null,
                  entryYear: c.entryYear,
                }))}
              />
            </Card>
            <Card>
              <CardHeader title="Data rombel" />
              <ClassGroupForm
                mode="edit"
                classGroupId={group.id}
                defaults={{
                  name: group.name,
                  gradeLevel: group.gradeLevel,
                  majorId: group.majorId ?? "",
                  room: group.room ?? "",
                  homeroomTeacherId: group.homeroomTeacherId ?? "",
                }}
                {...options}
                existingNames={options.existingNames.filter((n) => n !== group.name)}
              />
            </Card>
            <Card>
              <CardHeader title="Hapus rombel" description="Hanya bisa untuk rombel tanpa siswa dan tanpa kelas mapel." />
              <DeleteClassGroup classGroupId={group.id} name={group.name} />
            </Card>
          </div>
        )}
      </div>
    </>
  );
}
