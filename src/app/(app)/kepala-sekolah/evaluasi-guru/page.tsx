import { ChevronRight } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Avatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";
import { requireRole } from "@/lib/auth/dal";
import { ACTIVITY_ALERT } from "@/lib/data/activity";
import { getCourseMonitoring } from "@/lib/data/monitoring";
import { getActiveSemester } from "@/lib/data/period";
import { prisma } from "@/lib/prisma";
import { formatPercent } from "@/lib/utils";

export const metadata: Metadata = { title: "Evaluasi Guru" };

export default async function TeacherEvaluationListPage() {
  await requireRole("KEPALA_SEKOLAH");
  const semester = await getActiveSemester();
  const header = <PageHeader title="Evaluasi Guru" description="Aktivitas mengajar tiap guru semester ini: isi kelas, modul ajar, keaktifan siswa, dan ketepatan menilai." />;
  if (!semester) {
    return (
      <>
        {header}
        <Card>
          <EmptyState title="Belum ada semester aktif" />
        </Card>
      </>
    );
  }
  const [{ rows }, unread] = await Promise.all([
    getCourseMonitoring(semester.id),
    prisma.evaluationNote.groupBy({ by: ["teacherId"], where: { acknowledgedAt: null }, _count: { _all: true } }),
  ]);
  const unreadBy = new Map(unread.map((u) => [u.teacherId, u._count._all]));
  const teachers = [...new Set(rows.map((r) => r.teacherId))].map((teacherId) => {
    const list = rows.filter((r) => r.teacherId === teacherId);
    const withActivity = list.filter((r) => r.activity !== null);
    return {
      teacherId,
      name: list[0].teacherName,
      courses: list.length,
      materials: list.reduce((s, r) => s + r.materials, 0),
      emptyCourses: list.filter((r) => r.materials === 0).length,
      approved: list.filter((r) => r.module === "APPROVED").length,
      backlog: list.reduce((s, r) => s + r.backlog, 0),
      activity: withActivity.length ? withActivity.reduce((s, r) => s + r.activity!, 0) / withActivity.length : null,
      unread: unreadBy.get(teacherId) ?? 0,
    };
  });
  teachers.sort((a, b) => b.backlog + b.emptyCourses - (a.backlog + a.emptyCourses) || a.name.localeCompare(b.name));

  return (
    <>
      {header}
      <p className="mb-4 text-sm text-ink-muted">Guru dengan antrean penilaian lewat sepekan atau kelas tanpa materi ada di urutan atas.</p>
      <ul className="space-y-2">
        {teachers.map((t) => (
          <li key={t.teacherId}>
            <Link href={`/kepala-sekolah/evaluasi-guru/${t.teacherId}`} className="group flex flex-wrap items-center gap-4 rounded-2xl bg-white p-4 shadow-card transition hover:ring-1 hover:ring-primary-200 sm:p-5">
              <Avatar name={t.name} />
              <span className="min-w-0 flex-1">
                <span className="block wrap-break-word font-display font-bold">{t.name}</span>
                <span className="block text-xs text-ink-muted">
                  {t.courses} kelas · {t.materials} materi · modul disetujui {t.approved}/{t.courses}
                </span>
              </span>
              <span className="flex flex-wrap gap-1.5">
                {t.backlog > 0 && <Badge tone="red">{t.backlog} belum dinilai</Badge>}
                {t.emptyCourses > 0 && <Badge tone="peach">{t.emptyCourses} kelas tanpa materi</Badge>}
                {t.activity !== null && <Badge tone={t.activity < ACTIVITY_ALERT ? "amber" : "lime"}>Keaktifan {formatPercent(Math.round(t.activity))}</Badge>}
                {t.unread > 0 && <Badge tone="slate">{t.unread} catatan belum dibaca</Badge>}
              </span>
              <ChevronRight className="size-5 shrink-0 text-ink-muted transition group-hover:translate-x-0.5" aria-hidden />
            </Link>
          </li>
        ))}
      </ul>
    </>
  );
}
