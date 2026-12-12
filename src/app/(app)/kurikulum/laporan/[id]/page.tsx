import { ArrowLeft, MessageSquareText } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { DeleteReport, EditReportForm, SubmitReport } from "@/components/reports/report-forms";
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

const NOTICE: Record<string, string> = {
  baru: "Laporan tersusun sebagai draf. Tambahkan ringkasan lalu ajukan ke kepala sekolah.",
  ajukan: "Laporan diajukan. Kepala sekolah sudah mendapat notifikasi.",
};

export default async function CurriculumReportPage({ params, searchParams }: PageProps<"/kurikulum/laporan/[id]">) {
  await requireRole("KURIKULUM");
  const { id } = await params;
  const { disimpan } = await searchParams;
  const report = await prisma.academicReport.findUnique({
    where: { id },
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
      updatedAt: true,
      semester: { select: { type: true, academicYear: { select: { name: true } } } },
      classGroup: { select: { name: true } },
      createdBy: { select: { name: true } },
      reviewedBy: { select: { name: true } },
    },
  });
  if (!report) notFound();
  const editable = report.status === "DRAFT" || report.status === "REJECTED";
  const notice = typeof disimpan === "string" ? NOTICE[disimpan] : undefined;

  return (
    <>
      <Link href="/kurikulum/laporan" className="mb-3 inline-flex items-center gap-1 text-sm font-semibold text-primary-600 hover:text-primary-700">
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
      {notice && (
        <Alert kind="success" className="mb-6">
          {notice}
        </Alert>
      )}
      {report.reviewNote && report.reviewedAt && (
        <div className={report.status === "REJECTED" ? "mb-6 rounded-2xl bg-red-50 p-5 text-sm" : "mb-6 rounded-2xl bg-secondary-50 p-5 text-sm"}>
          <p className="flex items-center gap-1.5 font-display font-bold">
            <MessageSquareText className="size-4" aria-hidden />
            {report.status === "REJECTED" ? "Dikembalikan kepala sekolah" : "Catatan kepala sekolah"}
          </p>
          <p className="mt-1 leading-relaxed whitespace-pre-line">{report.reviewNote}</p>
          <p className="mt-1 text-xs text-ink-muted">
            {report.reviewedBy?.name}, {formatDateTime(report.reviewedAt)}
          </p>
        </div>
      )}

      <div className="grid gap-6 xl:grid-cols-12">
        <div className="min-w-0 space-y-6 xl:col-span-8">
          {!editable && report.summary && (
            <Card>
              <CardHeader title="Ringkasan" />
              <p className="text-sm leading-relaxed whitespace-pre-line">{report.summary}</p>
            </Card>
          )}
          <Card>
            <CardHeader title="Data" description={`Disusun oleh ${report.createdBy.name}. Terakhir diubah ${formatDateTime(report.updatedAt)}.`} />
            <ReportTable data={report.data} />
          </Card>
        </div>
        <div className="min-w-0 space-y-6 xl:col-span-4">
          {editable ? (
            <>
              <Card>
                <CardHeader title={report.status === "REJECTED" ? "Perbaiki laporan" : "Lengkapi laporan"} />
                <EditReportForm reportId={report.id} title={report.title} summary={report.summary ?? ""} />
              </Card>
              <Card>
                <CardHeader title="Ajukan" description="Kepala sekolah akan menyetujui atau mengembalikan dengan catatan." />
                <SubmitReport reportId={report.id} resubmit={report.status === "REJECTED"} />
              </Card>
              {report.status === "DRAFT" && (
                <Card>
                  <DeleteReport reportId={report.id} />
                </Card>
              )}
            </>
          ) : (
            <Card>
              <CardHeader title="Status" />
              <p className="text-sm text-ink-soft">
                {report.status === "SUBMITTED"
                  ? `Diajukan ${report.submittedAt ? formatDateTime(report.submittedAt) : ""}. Menunggu keputusan kepala sekolah.`
                  : `Disetujui ${report.reviewedAt ? formatDateTime(report.reviewedAt) : ""}. Laporan ini sudah final.`}
              </p>
            </Card>
          )}
        </div>
      </div>
    </>
  );
}
