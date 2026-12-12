import { ArrowLeft, ArrowRight, Download, ExternalLink, FileText } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { CompleteButton, RecordVisit } from "@/components/courses/material-progress";
import { Badge } from "@/components/ui/badge";
import { ButtonLink } from "@/components/ui/button";
import { Card, CardHeader } from "@/components/ui/card";
import { requireStudent } from "@/lib/auth/dal";
import { getStudentCourse } from "@/lib/courses/access";
import { formatDate } from "@/lib/datetime";
import { MATERIAL_TYPE, youtubeEmbed } from "@/lib/materials";
import { prisma } from "@/lib/prisma";
import { cn, formatBytes } from "@/lib/utils";

async function loadMaterial(id: string, studentId: string) {
  const material = await prisma.material.findFirst({
    where: { id, status: "PUBLISHED" },
    select: {
      id: true,
      courseId: true,
      title: true,
      type: true,
      description: true,
      url: true,
      allowDownload: true,
      publishedAt: true,
      section: { select: { id: true, title: true } },
      files: { orderBy: { createdAt: "asc" }, select: { id: true, originalName: true, mimeType: true, size: true } },
      progress: { where: { studentId }, select: { completedAt: true } },
    },
  });
  if (!material) return null;
  const course = await getStudentCourse(material.courseId, studentId);
  return course ? { material, course } : null;
}

export async function generateMetadata({ params }: PageProps<"/siswa/materi/[id]">): Promise<Metadata> {
  const user = await requireStudent();
  const { id } = await params;
  const found = await loadMaterial(id, user.studentId);
  return { title: found?.material.title ?? "Materi" };
}

export default async function StudentMaterialPage({ params }: PageProps<"/siswa/materi/[id]">) {
  const user = await requireStudent();
  const { id } = await params;
  const found = await loadMaterial(id, user.studentId);
  if (!found) notFound();
  const { material, course } = found;
  const meta = MATERIAL_TYPE[material.type];
  const embed = material.type === "VIDEO" ? youtubeEmbed(material.url) : null;
  const video = material.files.find((f) => f.mimeType === "video/mp4");
  const images = material.files.filter((f) => f.mimeType.startsWith("image/"));

  const siblings = material.section
    ? await prisma.material.findMany({
        where: { sectionId: material.section.id, status: "PUBLISHED" },
        orderBy: [{ order: "asc" }, { createdAt: "asc" }],
        select: { id: true, title: true, progress: { where: { studentId: user.studentId }, select: { completedAt: true } } },
      })
    : [];
  const position = siblings.findIndex((s) => s.id === material.id);
  const next = siblings[position + 1];

  return (
    <>
      <RecordVisit materialId={material.id} />
      <Link href={`/siswa/kelas/${course.id}`} className="mb-3 inline-flex items-center gap-1 text-sm font-semibold text-primary-600 hover:text-primary-700">
        <ArrowLeft className="size-4" aria-hidden />
        {course.subject.name}
      </Link>
      <div className="mb-6">
        {material.section && <p className="font-display text-xs font-bold text-primary-600">{material.section.title}</p>}
        <h1 className="mt-1 font-display text-2xl leading-tight font-extrabold tracking-tight sm:text-3xl">{material.title}</h1>
        <div className="mt-2 flex flex-wrap items-center gap-1.5">
          <Badge tone="violet">
            <meta.icon aria-hidden />
            {meta.label}
          </Badge>
          <Badge tone="outline">{course.teacher.user.name}</Badge>
          {material.publishedAt && <Badge tone="slate">{formatDate(material.publishedAt)}</Badge>}
        </div>
      </div>

      <div className="grid gap-6 xl:grid-cols-12">
        <div className="min-w-0 space-y-6 xl:col-span-8">
          {embed && (
            <div className="overflow-hidden rounded-2xl bg-ink shadow-card">
              <iframe
                src={embed}
                title={material.title}
                className="aspect-video w-full"
                allow="accelerometer; encrypted-media; gyroscope; picture-in-picture"
                allowFullScreen
                referrerPolicy="strict-origin-when-cross-origin"
              />
            </div>
          )}
          {!embed && video && (
            <video controls preload="metadata" className="aspect-video w-full rounded-2xl bg-ink shadow-card" src={`/api/files/${video.id}`}>
              Browser kamu belum bisa memutar video ini.
            </video>
          )}

          {material.description && (
            <Card>
              <div className={cn("text-[15px] leading-relaxed whitespace-pre-line text-ink-soft", material.type === "TEXT" && "text-base text-ink")}>{material.description}</div>
            </Card>
          )}

          {material.url && !embed && (
            <a
              href={material.url}
              target="_blank"
              rel="noopener noreferrer"
              className="group flex items-center gap-4 rounded-2xl bg-periwinkle-100 p-5 transition hover:bg-periwinkle-200"
            >
              <span className="grid size-12 shrink-0 place-items-center rounded-2xl bg-white text-periwinkle-600">
                <ExternalLink className="size-5" aria-hidden />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block font-display font-bold">Buka tautan materi</span>
                <span className="block wrap-anywhere text-sm text-ink-soft">{material.url}</span>
              </span>
              <ArrowRight className="size-5 shrink-0 transition group-hover:translate-x-0.5" aria-hidden />
            </a>
          )}

          {images.map((image) => (
            // eslint-disable-next-line @next/next/no-img-element -- file privat dari endpoint terproteksi, bukan aset statis
            <img key={image.id} src={`/api/files/${image.id}`} alt={image.originalName} className="w-full rounded-2xl bg-white shadow-card" />
          ))}

          {material.files.length > 0 && (
            <Card>
              <CardHeader title="File materi" />
              <ul className="space-y-2">
                {material.files.map((file) => (
                  <li key={file.id} className="flex flex-wrap items-center gap-3 rounded-2xl bg-canvas p-3.5">
                    <FileText className="size-5 shrink-0 text-primary-600" aria-hidden />
                    <span className="min-w-0 flex-1">
                      <span className="block wrap-anywhere text-sm font-semibold">{file.originalName}</span>
                      <span className="text-xs text-ink-muted">{formatBytes(file.size)}</span>
                    </span>
                    <span className="flex shrink-0 gap-2">
                      {(file.mimeType === "application/pdf" || file.mimeType.startsWith("image/") || file.mimeType === "video/mp4") && (
                        <ButtonLink href={`/api/files/${file.id}`} target="_blank" variant="outline" size="sm" prefetch={false}>
                          Buka
                        </ButtonLink>
                      )}
                      {material.allowDownload && (
                        <ButtonLink href={`/api/files/${file.id}?unduh=1`} variant="secondary" size="sm" prefetch={false}>
                          <Download aria-hidden />
                          Unduh
                        </ButtonLink>
                      )}
                    </span>
                  </li>
                ))}
              </ul>
            </Card>
          )}
        </div>

        <div className="min-w-0 space-y-6 xl:col-span-4">
          <Card>
            <CardHeader title="Progres" description="Tandai selesai setelah kamu paham isinya, supaya progres kelasmu tercatat." />
            <CompleteButton materialId={material.id} completed={Boolean(material.progress[0]?.completedAt)} />
            {next && (
              <ButtonLink href={`/siswa/materi/${next.id}`} variant="ghost" className="mt-3 w-full">
                Materi berikutnya
                <ArrowRight aria-hidden />
              </ButtonLink>
            )}
          </Card>
          {siblings.length > 1 && (
            <Card>
              <CardHeader title="Di bab ini" />
              <ol className="space-y-1.5">
                {siblings.map((s, i) => (
                  <li key={s.id}>
                    <Link
                      href={`/siswa/materi/${s.id}`}
                      aria-current={s.id === material.id ? "page" : undefined}
                      className={cn(
                        "flex items-center gap-3 rounded-2xl px-3 py-2 text-sm transition",
                        s.id === material.id ? "bg-primary-50 font-semibold text-primary-800" : "hover:bg-canvas",
                      )}
                    >
                      <span
                        className={cn(
                          "grid size-6 shrink-0 place-items-center rounded-full text-xs font-bold",
                          s.progress[0]?.completedAt ? "bg-secondary-300 text-secondary-950" : "bg-canvas text-ink-soft",
                        )}
                      >
                        {i + 1}
                      </span>
                      <span className="min-w-0 wrap-break-word">{s.title}</span>
                    </Link>
                  </li>
                ))}
              </ol>
            </Card>
          )}
        </div>
      </div>
    </>
  );
}
