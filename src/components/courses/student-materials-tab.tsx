import { ChevronRight, CircleCheck } from "lucide-react";
import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { daysBetween, formatShortDate, wibDate } from "@/lib/datetime";
import { MATERIAL_TYPE } from "@/lib/materials";
import { prisma } from "@/lib/prisma";
import { cn } from "@/lib/utils";

export async function StudentMaterialsTab({ courseId, studentId }: { courseId: string; studentId: string }) {
  const sections = await prisma.courseSection.findMany({
    where: { courseId },
    orderBy: [{ order: "asc" }, { createdAt: "asc" }],
    select: {
      id: true,
      title: true,
      description: true,
      materials: {
        where: { status: "PUBLISHED" },
        orderBy: [{ order: "asc" }, { createdAt: "asc" }],
        select: { id: true, title: true, type: true, publishedAt: true, progress: { where: { studentId }, select: { completedAt: true } } },
      },
    },
  });
  const visible = sections.filter((s) => s.materials.length > 0);
  const today = wibDate();

  if (visible.length === 0) {
    return (
      <Card>
        <EmptyState title="Belum ada materi" description="Materi muncul di sini setelah gurumu menerbitkannya." />
      </Card>
    );
  }

  return (
    <div className="space-y-4">
      {visible.map((section, index) => {
        const done = section.materials.filter((m) => m.progress[0]?.completedAt).length;
        return (
          <Card key={section.id}>
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="font-display text-[11px] font-bold text-primary-600">Bab {index + 1}</p>
                <h2 className="font-display text-lg font-extrabold">{section.title}</h2>
                {section.description && <p className="mt-0.5 text-sm text-ink-muted">{section.description}</p>}
              </div>
              <Badge tone={done === section.materials.length ? "lime" : "slate"} className="shrink-0 tabular-nums">
                {done}/{section.materials.length} selesai
              </Badge>
            </div>
            <ul className="mt-4 space-y-2">
              {section.materials.map((material) => {
                const meta = MATERIAL_TYPE[material.type];
                const progress = material.progress[0];
                const isNew = !progress && material.publishedAt && daysBetween(wibDate(material.publishedAt), today) <= 7;
                return (
                  <li key={material.id}>
                    <Link href={`/siswa/materi/${material.id}`} className="group flex items-center gap-3 rounded-2xl bg-canvas p-3.5 transition hover:bg-primary-50">
                      <span
                        className={cn(
                          "grid size-10 shrink-0 place-items-center rounded-xl",
                          progress?.completedAt ? "bg-secondary-300 text-secondary-950" : "bg-white text-primary-600",
                        )}
                      >
                        {progress?.completedAt ? <CircleCheck className="size-[18px]" aria-label="Selesai" /> : <meta.icon className="size-[18px]" aria-hidden />}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block font-display text-sm font-bold">{material.title}</span>
                        <span className="block text-xs text-ink-muted">
                          {meta.label}
                          {material.publishedAt && ` · ${formatShortDate(material.publishedAt)}`}
                          {progress && !progress.completedAt && " · sedang dibaca"}
                        </span>
                      </span>
                      {isNew && <Badge tone="violet">Baru</Badge>}
                      <ChevronRight className="size-5 shrink-0 text-ink-muted transition group-hover:translate-x-0.5" aria-hidden />
                    </Link>
                  </li>
                );
              })}
            </ul>
          </Card>
        );
      })}
    </div>
  );
}
