import { ArrowLeft, ShieldCheck } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { AccountSecurity } from "@/components/admin/account-security";
import { EditUserForm } from "@/components/admin/user-form";
import { LoginHistory } from "@/components/pages/login-history";
import { Avatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Card, CardHeader } from "@/components/ui/card";
import { accountStatus } from "@/lib/admin/users";
import { requireRole } from "@/lib/auth/dal";
import { ROLE_META, sortRoles } from "@/lib/auth/roles";
import { getActiveSemester } from "@/lib/data/period";
import { formatDate, timeAgo } from "@/lib/datetime";
import { STUDENT_STATUS } from "@/lib/labels";
import { prisma } from "@/lib/prisma";

export async function generateMetadata({ params }: PageProps<"/admin/pengguna/[id]">): Promise<Metadata> {
  const { id } = await params;
  const user = await prisma.user.findUnique({ where: { id }, select: { name: true } });
  return { title: user?.name ?? "Pengguna" };
}

export default async function UserDetailPage({ params }: PageProps<"/admin/pengguna/[id]">) {
  const admin = await requireRole("ADMIN");
  const { id } = await params;
  const semester = await getActiveSemester();

  const user = await prisma.user.findUnique({
    where: { id },
    select: {
      id: true,
      name: true,
      username: true,
      nomorInduk: true,
      roles: true,
      gender: true,
      phone: true,
      isActive: true,
      mustChangePassword: true,
      lastLoginAt: true,
      createdAt: true,
      loginEvents: {
        orderBy: { createdAt: "desc" },
        take: 5,
        select: { id: true, success: true, reason: true, ipAddress: true, userAgent: true, createdAt: true },
      },
      student: {
        select: {
          nisn: true,
          status: true,
          entryYear: true,
          enrollments: { where: { academicYearId: semester?.academicYearId ?? "" }, select: { classGroup: { select: { name: true } } } },
        },
      },
      teacher: {
        select: { nuptk: true, _count: { select: { courses: { where: { semesterId: semester?.id ?? "" } } } } },
      },
    },
  });
  if (!user) notFound();

  const status = accountStatus(user);
  const isSelf = user.id === admin.id;
  const roles = sortRoles(user.roles);
  const className = user.student?.enrollments[0]?.classGroup.name;

  return (
    <>
      <Link href="/admin/pengguna" className="mb-3 inline-flex items-center gap-1 text-sm font-semibold text-primary-600 hover:text-primary-700">
        <ArrowLeft className="size-4" aria-hidden />
        Pengguna
      </Link>

      <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-center">
        <Avatar name={user.name} size="lg" className="ring-4 ring-white" />
        <div className="min-w-0 flex-1">
          <h1 className="font-display text-2xl font-extrabold tracking-tight sm:text-3xl">{user.name}</h1>
          <div className="mt-2 flex flex-wrap items-center gap-1.5">
            {roles.map((role) => (
              <Badge key={role} tone="violet">
                {ROLE_META[role].label}
              </Badge>
            ))}
            <Badge tone={status.tone}>{status.label}</Badge>
            {isSelf && <Badge tone="outline">Akunmu</Badge>}
          </div>
        </div>
        <p className="text-sm text-ink-muted sm:text-right">
          Dibuat {formatDate(user.createdAt)}
          <br />
          {user.lastLoginAt ? `Terakhir masuk ${timeAgo(user.lastLoginAt, new Date(), true)}` : "Belum pernah masuk"}
        </p>
      </div>

      <div className="grid gap-6 xl:grid-cols-12">
        <Card className="min-w-0 xl:col-span-7 xl:self-start">
          <CardHeader title="Data akun" description="Nama, peran, dan data yang dipakai untuk masuk." />
          <EditUserForm
            userId={user.id}
            defaults={{
              name: user.name,
              username: user.username,
              nomorInduk: user.nomorInduk ?? "",
              roles,
              gender: user.gender ?? "",
              phone: user.phone ?? "",
            }}
          />
        </Card>

        <div className="min-w-0 space-y-6 xl:col-span-5">
          <Card>
            <CardHeader title="Keamanan" action={<ShieldCheck className="size-6 text-secondary-600" aria-hidden />} />
            {isSelf ? (
              <p className="text-sm text-ink-soft">
                Ini akunmu sendiri. Ganti password lewat halaman{" "}
                <Link href="/admin/profil" className="font-semibold text-primary-600 hover:text-primary-700">
                  Profil
                </Link>
                .
              </p>
            ) : (
              <AccountSecurity userId={user.id} name={user.name} isActive={user.isActive} />
            )}
          </Card>

          {(user.student || user.teacher) && (
            <Card>
              <CardHeader title={user.student ? "Data siswa" : "Data guru"} />
              <dl className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-6 gap-y-2.5 text-sm">
                {user.student && (
                  <>
                    <dt className="text-ink-muted">Rombel</dt>
                    <dd className="font-semibold">{className ?? <span className="text-tertiary-800">Belum masuk rombel</span>}</dd>
                    <dt className="text-ink-muted">NISN</dt>
                    <dd>{user.student.nisn ?? "-"}</dd>
                    <dt className="text-ink-muted">Angkatan</dt>
                    <dd>{user.student.entryYear ?? "-"}</dd>
                    <dt className="text-ink-muted">Status</dt>
                    <dd>
                      <Badge tone={STUDENT_STATUS[user.student.status].tone}>{STUDENT_STATUS[user.student.status].label}</Badge>
                    </dd>
                  </>
                )}
                {user.teacher && (
                  <>
                    <dt className="text-ink-muted">NUPTK</dt>
                    <dd>{user.teacher.nuptk ?? "-"}</dd>
                    <dt className="text-ink-muted">Kelas diampu</dt>
                    <dd>{user.teacher._count.courses} kelas semester ini</dd>
                  </>
                )}
              </dl>
              <p className="mt-4 text-xs text-ink-muted">
                {user.student ? "Penempatan rombel diatur di menu Kelas & Rombel." : "Penugasan mengajar diatur oleh Waka Kurikulum."}
              </p>
            </Card>
          )}

          <Card>
            <CardHeader title="Riwayat masuk" description="Lima percobaan terakhir." />
            <LoginHistory logins={user.loginEvents} />
          </Card>
        </div>
      </div>
    </>
  );
}
