import { ShieldCheck } from "lucide-react";
import { LoginHistory } from "@/components/pages/login-history";
import { ChangePasswordForm } from "@/components/forms/change-password-form";
import { Avatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Card, CardHeader } from "@/components/ui/card";
import { PageHeader } from "@/components/ui/page-header";
import type { CurrentUser } from "@/lib/auth/dal";
import { ROLE_META } from "@/lib/auth/roles";
import { formatDate } from "@/lib/datetime";
import { prisma } from "@/lib/prisma";

export async function ProfilePage({ user }: { user: CurrentUser }) {
  const [details, logins] = await Promise.all([
    prisma.user.findUnique({
      where: { id: user.id },
      select: {
        phone: true,
        createdAt: true,
        student: {
          select: {
            nisn: true,
            enrollments: {
              where: { academicYear: { status: "ACTIVE" } },
              select: { classGroup: { select: { name: true } } },
            },
          },
        },
        teacher: { select: { position: true, employmentStatus: true } },
      },
    }),
    prisma.loginEvent.findMany({
      where: { userId: user.id },
      orderBy: { createdAt: "desc" },
      take: 6,
      select: { id: true, success: true, reason: true, ipAddress: true, userAgent: true, createdAt: true },
    }),
  ]);

  const rows: [string, string | null | undefined][] = [
    ["Username", user.username],
    [user.studentId ? "NIS" : "Nomor induk", user.nomorInduk],
    ["NISN", details?.student?.nisn],
    ["Rombel", details?.student?.enrollments[0]?.classGroup.name],
    ["Jabatan", details?.teacher?.position],
    ["Status kepegawaian", details?.teacher?.employmentStatus],
    ["Telepon", details?.phone],
    ["Akun dibuat", details ? formatDate(details.createdAt) : null],
  ];

  return (
    <>
      <PageHeader title="Profil & keamanan" description="Data akunmu dan pengaturan password." />
      <div className="grid gap-5 lg:grid-cols-5">
        <Card className="lg:col-span-2">
          <div className="flex items-center gap-4">
            <Avatar name={user.name} size="xl" />
            <div className="min-w-0">
              <p className="font-display text-xl font-bold">{user.name}</p>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {user.roles.map((role) => (
                  <Badge key={role} tone="violet">
                    {ROLE_META[role].label}
                  </Badge>
                ))}
              </div>
            </div>
          </div>
          <dl className="mt-6 divide-y divide-line">
            {rows
              .filter(([, value]) => value)
              .map(([label, value]) => (
                <div key={label} className="flex justify-between gap-4 py-3 text-sm">
                  <dt className="text-ink-muted">{label}</dt>
                  <dd className="text-right font-medium break-all">{value}</dd>
                </div>
              ))}
          </dl>
          <p className="mt-4 text-xs text-ink-muted">Ada data yang salah? Hubungi admin sekolah untuk memperbaikinya.</p>
        </Card>

        <Card className="lg:col-span-3">
          <CardHeader title="Ganti password" description="Gunakan password yang tidak kamu pakai di aplikasi lain." />
          <ChangePasswordForm />
        </Card>

        <Card className="lg:col-span-5">
          <CardHeader
            title="Aktivitas login terakhir"
            description="Kalau ada login yang tidak kamu kenali, segera ganti password dan kabari admin."
            action={<ShieldCheck className="size-6 text-secondary-600" aria-hidden />}
          />
          <LoginHistory logins={logins} />
        </Card>
      </div>
    </>
  );
}
