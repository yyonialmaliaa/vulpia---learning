import { Paperclip, Plus } from "lucide-react";
import Link from "next/link";
import { AddSection, MaterialActions, SectionActions } from "@/components/courses/section-controls";
import { Badge } from "@/components/ui/badge";
import { ButtonLink } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { formatShortDate } from "@/lib/datetime";
import { MATERIAL_TYPE } from "@/lib/materials";
import { prisma } from "@/lib/prisma";

export async function TeacherMaterialsTab({ courseId, students, editable }: { courseId: string; students: number; editable: boolean }) {
  const sections = await prisma.courseSection.findMany({
    where: { courseId },
    orderBy: [{ order: "asc" }, { createdAt: "asc" }],
    select: {
      id: true,
      title: true,
      description: true,
      _count: { select: { assignments: true } },
      materials: {
        orderBy: [{ order: "asc" }, { createdAt: "asc" }],
        select: {
          id: true,
          title: true,
          type: true,
          status: true,
          publishedAt: true,
          _count: { select: { files: true, progress: { where: { completedAt: { not: null } } } } },
        },
      },
    },
  });

  return (
    <div className="space-y-4">
      {sections.length === 0 && (
        <Card>
          <EmptyState title="Belum ada bab" description="Buat bab pertama, lalu tambahkan materi di dalamnya." />
        </Card>
      )}
      {sections.map((section, index) => (
        <Card key={section.id} id={`bab-${section.id}`}>
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="font-display text-[11px] font-bold text-primary-600">Bab {index + 1}</p>
              <h2 className="font-display text-lg font-extrabold">{section.title}</h2>
              {section.description && <p className="mt-0.5 text-sm text-ink-muted">{section.description}</p>}
            </div>
            {editable && (
              <SectionActions
                courseId={courseId}
                section={{ id: section.id, title: section.title, description: section.description ?? "" }}
                empty={section.materials.length === 0 && section._count.assignments === 0}
              />
            )}
          </div>

          {section.materials.length === 0 ? (
            <p className="mt-4 rounded-2xl bg-canvas p-4 text-sm text-ink-muted">Belum ada materi di bab ini.</p>
          ) : (
            <ul className="mt-4 space-y-2">
              {section.materials.map((material) => {
                const meta = MATERIAL_TYPE[material.type];
                const published = material.status === "PUBLISHED";
                return (
                  <li key={material.id} className="rounded-2xl bg-canvas p-3.5">
                    <div className="flex items-start gap-3">
                      <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-white text-primary-600">
                        <meta.icon className="size-[18px]" aria-hidden />
                      </span>
                      <div className="min-w-0 flex-1">
                        <Link href={`/guru/kelas/${courseId}/materi/${material.id}`} className="font-display text-sm font-bold hover:text-primary-700">
                          {material.title}
                        </Link>
                        <div className="mt-1 flex flex-wrap items-center gap-1.5 text-xs text-ink-muted">
                          {published ? <Badge tone="lime">Terbit {material.publishedAt && formatShortDate(material.publishedAt)}</Badge> : <Badge tone="slate">Draf</Badge>}
                          <span>{meta.label}</span>
                          {material._count.files > 0 && (
                            <span className="inline-flex items-center gap-1">
                              <Paperclip className="size-3.5" aria-hidden />
                              {material._count.files} file
                            </span>
                          )}
                          {published && (
                            <span>
                              · {material._count.progress} dari {students} siswa selesai
                            </span>
                          )}
                        </div>
                      </div>
                    </div>
                    {editable && (
                      <div className="mt-2 flex flex-wrap gap-1.5 pl-[3.25rem]">
                        <ButtonLink href={`/guru/kelas/${courseId}/materi/${material.id}`} variant="ghost" size="sm">
                          Ubah
                        </ButtonLink>
                        <MaterialActions courseId={courseId} materialId={material.id} title={material.title} published={published} />
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
          {editable && (
            <ButtonLink href={`/guru/kelas/${courseId}/materi/baru?bab=${section.id}`} variant="secondary" size="sm" className="mt-4">
              <Plus aria-hidden />
              Tambah materi di bab ini
            </ButtonLink>
          )}
        </Card>
      ))}
      {editable && <AddSection courseId={courseId} />}
    </div>
  );
}
