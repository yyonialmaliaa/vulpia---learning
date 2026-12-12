import type { Metadata } from "next";
import { AcknowledgeNote } from "@/components/monitoring/monitoring-forms";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";
import { requireTeacher } from "@/lib/auth/dal";
import { ROLE_META } from "@/lib/auth/roles";
import { formatDateTime } from "@/lib/datetime";
import { prisma } from "@/lib/prisma";

export const metadata: Metadata = { title: "Catatan evaluasi" };

export default async function TeacherNotesPage() {
  const user = await requireTeacher();
  const notes = await prisma.evaluationNote.findMany({
    where: { teacherId: user.teacherId },
    orderBy: [{ acknowledgedAt: { sort: "asc", nulls: "first" } }, { createdAt: "desc" }],
    select: {
      id: true,
      category: true,
      content: true,
      createdAt: true,
      acknowledgedAt: true,
      authorRole: true,
      author: { select: { name: true } },
      course: { select: { subject: { select: { name: true } }, classGroup: { select: { name: true } } } },
    },
  });
  return (
    <>
      <PageHeader title="Catatan evaluasi" description="Masukan dari kurikulum dan kepala sekolah. Tandai sudah dibaca supaya pengirim tahu catatannya sampai." />
      {notes.length === 0 ? (
        <Card>
          <EmptyState title="Belum ada catatan" />
        </Card>
      ) : (
        <ul className="max-w-3xl space-y-3">
          {notes.map((note) => (
            <li key={note.id} className="relative overflow-hidden rounded-2xl bg-white p-5 shadow-card sm:p-6">
              {!note.acknowledgedAt && <span className="absolute inset-y-0 left-0 w-1 bg-primary-500" aria-hidden />}
              <div className="flex flex-wrap items-center gap-1.5">
                {!note.acknowledgedAt && <Badge tone="red">Baru</Badge>}
                {note.category && <Badge tone="slate">{note.category}</Badge>}
                {note.course && (
                  <Badge tone="outline">
                    {note.course.subject.name} {note.course.classGroup.name}
                  </Badge>
                )}
              </div>
              <p className="mt-3 text-[15px] leading-relaxed whitespace-pre-line">{note.content}</p>
              <p className="mt-2 text-xs text-ink-muted">
                {note.author.name} ({ROLE_META[note.authorRole].label}) · {formatDateTime(note.createdAt)}
                {note.acknowledgedAt && ` · dibaca ${formatDateTime(note.acknowledgedAt)}`}
              </p>
              {!note.acknowledgedAt && (
                <div className="mt-3">
                  <AcknowledgeNote noteId={note.id} />
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
