import type { Metadata } from "next";
import { LoginSecurityForm, SchoolProfileForm, UploadLimitsForm } from "@/components/admin/settings-forms";
import { Card, CardHeader } from "@/components/ui/card";
import { PageHeader } from "@/components/ui/page-header";
import { requireRole } from "@/lib/auth/dal";
import { formatDateTime } from "@/lib/datetime";
import { prisma } from "@/lib/prisma";
import { getSetting } from "@/lib/settings";
import { MIME_TYPES, uploadRules } from "@/lib/storage/uploads";

export const metadata: Metadata = { title: "Pengaturan Sistem" };

export default async function SettingsPage() {
  await requireRole("ADMIN");
  const [profile, upload, security, updates] = await Promise.all([
    getSetting("school.profile"),
    uploadRules(),
    getSetting("security.login"),
    prisma.appSetting.findMany({ select: { key: true, updatedAt: true } }),
  ]);
  const updatedOf = (key: string) => {
    const row = updates.find((u) => u.key === key);
    return row ? `Terakhir diubah ${formatDateTime(row.updatedAt)}` : undefined;
  };

  return (
    <>
      <PageHeader title="Pengaturan Sistem" description="Profil sekolah, batas unggahan file, dan keamanan login. Setiap perubahan tercatat di audit log." />
      <div className="grid gap-6 xl:grid-cols-2">
        <Card>
          <CardHeader title="Profil sekolah" description={updatedOf("school.profile")} />
          <SchoolProfileForm defaults={profile} />
        </Card>
        <div className="space-y-6">
          <Card>
            <CardHeader title="Unggahan file" description={updatedOf("upload.limits") ?? "Berlaku untuk materi, tugas, modul ajar, dan laporan kendala."} />
            <UploadLimitsForm defaults={upload} available={Object.keys(MIME_TYPES)} />
          </Card>
          <Card>
            <CardHeader title="Keamanan login" description={updatedOf("security.login")} />
            <LoginSecurityForm defaults={security} />
          </Card>
        </div>
      </div>
    </>
  );
}
