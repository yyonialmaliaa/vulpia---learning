import { ArrowLeft } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { DecisionForm } from "@/components/reports/report-forms";
import { ReportTable } from "@/components/reports/report-view";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Card, CardHeader } from "@/components/ui/card";
import { requireRole } from "@/lib/auth/dal";
import { semesterLabel } from "@/lib/data/period";
import { formatDateTime } from "@/lib/datetime";
import { REPORT_STATUS, REPORT_TYPE } from "@/lib/labels";
import { prisma } from "@/lib/prisma";

export const metadata: Metadata = { title: "Laporan" };

export default async function PrincipalReportPage({ params, searchParams }: PageProps<"/kepala-sekolah/laporan/[id]">) {
  await requireRole("KEPALA_SEKOLAH");
  const { id } = await params;
  const { keputusan } = await searchParams;
  const report = await prisma.academicReport.findFirst({
    where: { id, status: { not: "DRAFT" } },
    select: {
      id: true,
      title: true,
      type: true,
      status: true,
      summary: true,
      data: true,
      submittedAt: true,
      reviewedAt: true,
      reviewNote: true,
      semester: { select: { type: true, academicYear: { select: { name: true } } } },
      classGroup: { select: { name: true } },
      createdBy: { select: { name: true } },
      reviewedBy: { select: { name: true } },
    },
  });
  if (!report) notFound();

  return (
    <>
      <Link href="/kepala-sekolah/laporan" className="mb-3 inline-flex items-center gap-1 text-sm font-semibold text-primary-600 hover:text-primary-700">
        <ArrowLeft className="size-4" aria-hidden />
        Laporan
      </Link>
      <div className="mb-6">
        <p className="font-display text-xs font-bold text-primary-600">{REPORT_TYPE[report.type]}</p>
        <h1 className="mt-1 font-display text-2xl leading-tight font-extrabold tracking-tight sm:text-3xl">{report.title}</h1>
        <div className="mt-2 flex flex-wrap items-center gap-1.5">
          <Badge tone={REPORT_STATUS[report.status].tone}>{REPORT_STATUS[report.status].label}</Badge>
          <Badge tone="outline">{semesterLabel(report.semester)}</Badge>
          <Badge tone="slate">{report.classGroup?.name ?? "Semua rombel"}</Badge>
        </div>
      </div>
      {keputusan === "setuju" && (
        <Alert kind="success" className="mb-6">
          Laporan disetujui. Kurikulum sudah diberi tahu.
        </Alert>
      )}
      {keputusan === "kembali" && (
        <Alert kind="success" className="mb-6">
          Laporan dikembalikan dengan catatanmu.
        </Alert>
      )}

      <div className="grid gap-6 xl:grid-cols-12">
        <div className="min-w-0 space-y-6 xl:col-span-8">
          <Card>
            <CardHeader title="Ringkasan" description={`Dari ${report.createdBy.name}${report.submittedAt ? `, diajukan ${formatDateTime(report.submittedAt)}` : ""}`} />
            <p className="text-sm leading-relaxed whitespace-pre-line">{report.summary ?? "Tidak ada ringkasan."}</p>
          </Card>
          <Card>
            <CardHeader title="Data" />
            <ReportTable data={report.data} />
          </Card>
        </div>
        <Card className="min-w-0 xl:col-span-4 xl:self-start">
          {report.status === "SUBMITTED" ? (
            <>
              <CardHeader title="Keputusan" description="Kurikulum mendapat notifikasi atas keputusanmu." />
              <DecisionForm reportId={report.id} />
            </>
          ) : (
            <>
              <CardHeader title={report.status === "APPROVED" ? "Sudah disetujui" : "Dikembalikan"} description={report.reviewedAt ? `${report.reviewedBy?.name}, ${formatDateTime(report.reviewedAt)}` : undefined} />
              {report.reviewNote && <p className="text-sm leading-relaxed whitespace-pre-line text-ink-soft">{report.reviewNote}</p>}
            </>
          )}
        </Card>
      </div>
    </>
  );
}
