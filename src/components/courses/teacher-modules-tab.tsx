import { MessageSquareText, Pencil } from "lucide-react";
import Link from "next/link";
import { FileList } from "@/components/courses/file-list";
import { ModuleForm } from "@/components/monitoring/monitoring-forms";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Card, CardHeader } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { formatDateTime } from "@/lib/datetime";
import { REVIEW_STATUS } from "@/lib/labels";
import { prisma } from "@/lib/prisma";
import { uploadRules } from "@/lib/storage/uploads";

export async function TeacherModulesTab({ courseId, editable, editId, notice }: { courseId: string; editable: boolean; editId?: string; notice?: string }) {
  const [modules, rules] = await Promise.all([
    prisma.teachingModule.findMany({
      where: { courseId },
      orderBy: { updatedAt: "desc" },
      select: {
        id: true,
        title: true,
        description: true,
        status: true,
        reviewNote: true,
        reviewedAt: true,
        updatedAt: true,
        reviewedBy: { select: { name: true } },
        files: { orderBy: { createdAt: "asc" }, select: { id: true, originalName: true, size: true, mimeType: true } },
      },
    }),
    uploadRules(),
  ]);
  const editing = modules.find((m) => m.id === editId);

  return (
    <div className="grid gap-6 xl:grid-cols-12">
      <div className="min-w-0 space-y-3 xl:col-span-7">
        {notice === "baru" && <Alert kind="success">Modul ajar terkirim. Kurikulum akan mereviewnya.</Alert>}
        {notice === "revisi" && <Alert kind="success">Revisi modul ajar terkirim dan masuk antrean review lagi.</Alert>}
        {modules.length === 0 ? (
          <Card>
            <EmptyState title="Belum ada modul ajar" description="Unggah modul ajar kelas ini supaya bisa direview kurikulum." />
          </Card>
        ) : (
          modules.map((m) => (
            <article key={m.id} className="rounded-2xl bg-white p-5 shadow-card sm:p-6">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0">
                  <h2 className="font-display text-base font-bold">{m.title}</h2>
                  <p className="text-xs text-ink-muted">Dikirim {formatDateTime(m.updatedAt)}</p>
                </div>
                <Badge tone={REVIEW_STATUS[m.status].tone}>{REVIEW_STATUS[m.status].label}</Badge>
              </div>
              {m.description && <p className="mt-3 text-sm leading-relaxed whitespace-pre-line text-ink-soft">{m.description}</p>}
              {m.files.length > 0 && (
                <div className="mt-3">
                  <FileList files={m.files} />
                </div>
              )}
              {m.reviewNote && (
                <div className={m.status === "NEEDS_REVISION" ? "mt-3 rounded-2xl bg-red-50 p-4 text-sm" : "mt-3 rounded-2xl bg-secondary-50 p-4 text-sm"}>
                  <p className="flex items-center gap-1.5 font-display font-bold">
                    <MessageSquareText className="size-4" aria-hidden />
                    {m.status === "SUBMITTED" ? "Catatan review sebelumnya" : "Catatan review"}
                  </p>
                  <p className="mt-1 leading-relaxed whitespace-pre-line text-ink-soft">{m.reviewNote}</p>
                  {m.reviewedBy && m.reviewedAt && (
                    <p className="mt-1 text-xs text-ink-muted">
                      {m.reviewedBy.name}, {formatDateTime(m.reviewedAt)}
                    </p>
                  )}
                </div>
              )}
              {editable && (
                <Link
                  href={`/guru/kelas/${courseId}?tab=modul&modul=${m.id}#form-modul`}
                  className="mt-3 inline-flex items-center gap-1.5 text-sm font-semibold text-primary-700 hover:text-primary-800"
                >
                  <Pencil className="size-4" aria-hidden />
                  {m.status === "NEEDS_REVISION" ? "Kirim revisi" : "Perbarui modul"}
                </Link>
              )}
            </article>
          ))
        )}
      </div>
      {editable && (
        <Card id="form-modul" className="min-w-0 scroll-mt-28 xl:col-span-5 xl:self-start">
          <CardHeader
            title={editing ? `Perbarui: ${editing.title}` : "Unggah modul ajar"}
            description={editing ? "Setelah dikirim, modul masuk antrean review kurikulum lagi." : "PDF atau DOCX. Kurikulum akan mereview dan memberi catatan."}
          />
          <ModuleForm
            key={editing?.id ?? "baru"}
            courseId={courseId}
            rules={rules}
            defaults={{
              id: editing?.id,
              title: editing?.title ?? "",
              description: editing?.description ?? "",
              files: editing?.files.map((f) => ({ id: f.id, name: f.originalName, size: f.size })) ?? [],
            }}
          />
        </Card>
      )}
    </div>
  );
}
