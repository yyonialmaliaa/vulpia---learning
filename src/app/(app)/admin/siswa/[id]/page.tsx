import { ArrowLeft, ArrowRight } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { StudentProfileForm, StudentStatusForm } from "@/components/admin/student-forms";
import { Avatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Card, CardHeader } from "@/components/ui/card";
import { dayInput } from "@/lib/admin/periods";
import { accountStatus } from "@/lib/admin/users";
import { requireRole } from "@/lib/auth/dal";
import { STUDENT_STATUS } from "@/lib/labels";
import { prisma } from "@/lib/prisma";

export async function generateMetadata({ params }: PageProps<"/admin/siswa/[id]">): Promise<Metadata> {
  const { id } = await params;
  const student = await prisma.student.findUnique({ where: { id }, select: { user: { select: { name: true } } } });
  return { title: student?.user.name ?? "Data Siswa" };
}

export default async function StudentDetailPage({ params }: PageProps<"/admin/siswa/[id]">) {
  await requireRole("ADMIN");
  const { id } = await params;
  const student = await prisma.student.findUnique({
    where: { id },
    select: {
      id: true,
      nisn: true,
      birthPlace: true,
      birthDate: true,
      address: true,
      guardianName: true,
      guardianPhone: true,
      entryYear: true,
      status: true,
      user: { select: { id: true, name: true, nomorInduk: true, username: true, isActive: true, mustChangePassword: true, lastLoginAt: true } },
      enrollments: {
        orderBy: { academicYear: { startDate: "desc" } },
        select: { id: true, classGroup: { select: { id: true, name: true } }, academicYear: { select: { name: true, status: true } } },
      },
    },
  });
  if (!student) notFound();
  const account = accountStatus(student.user);
  const current = student.enrollments.find((e) => e.academicYear.status === "ACTIVE");

  return (
    <>
      <Link href="/admin/siswa" className="mb-3 inline-flex items-center gap-1 text-sm font-semibold text-primary-600 hover:text-primary-700">
        <ArrowLeft className="size-4" aria-hidden />
        Data Siswa
      </Link>
      <div className="mb-6 flex items-center gap-4">
        <Avatar name={student.user.name} size="lg" className="ring-4 ring-white" />
        <div className="min-w-0">
          <h1 className="font-display text-2xl font-extrabold tracking-tight sm:text-3xl">{student.user.name}</h1>
          <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
            <Badge tone="outline">NIS {student.user.nomorInduk ?? "-"}</Badge>
            <Badge tone={STUDENT_STATUS[student.status].tone}>{STUDENT_STATUS[student.status].label}</Badge>
            {current ? <Badge tone="violet">{current.classGroup.name}</Badge> : <Badge tone="peach">Belum punya rombel</Badge>}
          </div>
        </div>
      </div>

      <div className="grid gap-6 xl:grid-cols-12">
        <Card className="min-w-0 xl:col-span-7 xl:self-start">
          <CardHeader title="Biodata" description="Dipakai untuk rapor dan komunikasi dengan orang tua." />
          <StudentProfileForm
            studentId={student.id}
            defaults={{
              nisn: student.nisn ?? "",
              birthPlace: student.birthPlace ?? "",
              birthDate: student.birthDate ? dayInput(student.birthDate) : "",
              address: student.address ?? "",
              guardianName: student.guardianName ?? "",
              guardianPhone: student.guardianPhone ?? "",
              entryYear: student.entryYear ? String(student.entryYear) : "",
            }}
          />
        </Card>

        <div className="min-w-0 space-y-6 xl:col-span-5">
          <Card>
            <CardHeader title="Status kesiswaan" description="Siswa yang lulus, pindah, atau keluar tidak lagi dihitung di dashboard dan rekap." />
            <StudentStatusForm key={student.status} studentId={student.id} status={student.status} />
            <p className="mt-3 text-xs text-ink-muted">Akunnya tetap bisa masuk untuk melihat riwayat. Nonaktifkan lewat menu Pengguna kalau perlu.</p>
          </Card>

          <Card>
            <CardHeader title="Akun" />
            <Link href={`/admin/pengguna/${student.user.id}`} className="group flex items-center gap-3 rounded-2xl bg-canvas p-3.5 transition hover:bg-primary-50">
              <span className="min-w-0 flex-1">
                <span className="block text-sm font-semibold">Username {student.user.username}</span>
                <span className="block wrap-break-word text-xs text-ink-muted">NIS {student.user.nomorInduk ?? "-"}</span>
              </span>
              <Badge tone={account.tone}>{account.label}</Badge>
              <ArrowRight className="size-4 shrink-0 text-primary-600 transition group-hover:translate-x-0.5" aria-hidden />
            </Link>
          </Card>

          <Card>
            <CardHeader title="Riwayat rombel" />
            {student.enrollments.length === 0 ? (
              <p className="text-sm text-ink-muted">Belum pernah masuk rombel.</p>
            ) : (
              <ul className="space-y-2">
                {student.enrollments.map((e) => (
                  <li key={e.id}>
                    <Link href={`/admin/rombel/${e.classGroup.id}`} className="flex items-center justify-between gap-3 rounded-2xl bg-canvas px-3.5 py-2.5 text-sm transition hover:bg-primary-50">
                      <span className="font-semibold">{e.classGroup.name}</span>
                      <span className="text-xs text-ink-muted">{e.academicYear.name}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>
      </div>
    </>
  );
}
