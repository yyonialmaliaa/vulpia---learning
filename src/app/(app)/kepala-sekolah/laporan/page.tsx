import type { Metadata } from "next";
import { ReportList } from "@/components/reports/report-list";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { FilterChips } from "@/components/ui/filter-chips";
import { PageHeader } from "@/components/ui/page-header";
import type { ReportStatus } from "@/generated/prisma/enums";
import { requireRole } from "@/lib/auth/dal";
import { prisma } from "@/lib/prisma";

export const metadata: Metadata = { title: "Laporan" };

const FILTERS: Record<string, { label: string; status: ReportStatus }> = {
  menunggu: { label: "Menunggu persetujuan", status: "SUBMITTED" },
  disetujui: { label: "Disetujui", status: "APPROVED" },
  dikembalikan: { label: "Dikembalikan", status: "REJECTED" },
};

export default async function PrincipalReportsPage({ searchParams }: PageProps<"/kepala-sekolah/laporan">) {
  await requireRole("KEPALA_SEKOLAH");
  const { filter } = await searchParams;
  const key = typeof filter === "string" && filter in FILTERS ? filter : "menunggu";
  const [reports, counts] = await Promise.all([
    prisma.academicReport.findMany({
      where: { status: FILTERS[key].status },
      orderBy: key === "menunggu" ? { submittedAt: "asc" } : { reviewedAt: "desc" },
      take: 60,
      select: { id: true, title: true, type: true, status: true, updatedAt: true, submittedAt: true, createdBy: { select: { name: true } } },
    }),
    prisma.academicReport.groupBy({ by: ["status"], where: { status: { not: "DRAFT" } }, _count: { _all: true } }),
  ]);
  const countOf = new Map(counts.map((c) => [c.status, c._count._all]));
  return (
    <>
      <PageHeader title="Laporan" description="Laporan akademik dari kurikulum. Setujui atau kembalikan dengan catatan supaya diperbaiki." />
      <div className="mb-6">
        <FilterChips
          label="Saring laporan"
          surface="white"
          chips={Object.entries(FILTERS).map(([k, f]) => ({
            key: k,
            label: f.label,
            href: `/kepala-sekolah/laporan?filter=${k}`,
            active: k === key,
            count: countOf.get(f.status) ?? 0,
          }))}
        />
      </div>
      {reports.length === 0 ? (
        <Card>
          <EmptyState
            pose={key === "menunggu" ? "cheer" : "sleep"}
            title={key === "menunggu" ? "Tidak ada laporan yang menunggu" : "Belum ada laporan di sini"}
          />
        </Card>
      ) : (
        <div className="max-w-4xl">
          <ReportList rows={reports} hrefBase="/kepala-sekolah/laporan" />
        </div>
      )}
    </>
  );
}
