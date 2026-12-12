import type { Metadata } from "next";
import { CreateReportForm } from "@/components/reports/report-forms";
import { ReportList } from "@/components/reports/report-list";
import { Alert } from "@/components/ui/alert";
import { Card, CardHeader } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { FilterChips } from "@/components/ui/filter-chips";
import { PageHeader } from "@/components/ui/page-header";
import type { ReportStatus } from "@/generated/prisma/enums";
import { requireRole } from "@/lib/auth/dal";
import { getActiveSemester } from "@/lib/data/period";
import { REPORT_STATUS } from "@/lib/labels";
import { prisma } from "@/lib/prisma";

export const metadata: Metadata = { title: "Laporan" };

const STATUSES: ReportStatus[] = ["DRAFT", "SUBMITTED", "REJECTED", "APPROVED"];

export default async function CurriculumReportsPage({ searchParams }: PageProps<"/kurikulum/laporan">) {
  await requireRole("KURIKULUM");
  const { status, disimpan } = await searchParams;
  const semester = await getActiveSemester();
  const filter = STATUSES.find((s) => s === status);
  const [reports, groups, counts] = await Promise.all([
    prisma.academicReport.findMany({
      where: filter ? { status: filter } : {},
      orderBy: { updatedAt: "desc" },
      take: 60,
      select: { id: true, title: true, type: true, status: true, updatedAt: true, submittedAt: true, createdBy: { select: { name: true } } },
    }),
    prisma.classGroup.findMany({ where: { academicYearId: semester?.academicYearId ?? "" }, orderBy: [{ gradeLevel: "asc" }, { name: "asc" }], select: { id: true, name: true } }),
    prisma.academicReport.groupBy({ by: ["status"], _count: { _all: true } }),
  ]);
  const countOf = new Map(counts.map((c) => [c.status, c._count._all]));

  return (
    <>
      <PageHeader title="Laporan" description="Susun laporan akademik dari data terkini, lalu ajukan ke kepala sekolah untuk disetujui." />
      {disimpan === "hapus" && (
        <Alert kind="success" className="mb-6">
          Draf laporan dihapus.
        </Alert>
      )}
      <div className="mb-6">
        <FilterChips
          label="Status laporan"
          surface="white"
          chips={[
            { key: "", label: "Semua", href: "/kurikulum/laporan", active: !filter },
            ...STATUSES.map((s) => ({ key: s, label: REPORT_STATUS[s].label, href: `/kurikulum/laporan?status=${s}`, active: s === filter, count: countOf.get(s) ?? 0 })),
          ]}
        />
      </div>
      <div className="grid gap-6 xl:grid-cols-12">
        <div className="min-w-0 xl:col-span-7">
          {reports.length === 0 ? (
            <Card>
              <EmptyState title="Belum ada laporan di sini" />
            </Card>
          ) : (
            <ReportList rows={reports} hrefBase="/kurikulum/laporan" />
          )}
        </div>
        <Card className="min-w-0 xl:col-span-5 xl:self-start">
          <CardHeader title="Laporan baru" description="Data diambil dari kondisi saat ini dan bisa diperbarui selama masih draf." />
          {semester ? <CreateReportForm groups={groups} /> : <p className="text-sm text-ink-muted">Belum ada semester aktif.</p>}
        </Card>
      </div>
    </>
  );
}
