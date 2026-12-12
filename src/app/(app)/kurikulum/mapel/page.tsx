import { ChevronRight, Plus, Search } from "lucide-react";
import type { Metadata } from "next";
import Form from "next/form";
import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { Button, ButtonLink } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { Input } from "@/components/ui/input";
import { PageHeader } from "@/components/ui/page-header";
import type { Prisma, SubjectGroup } from "@/generated/prisma/client";
import { requireRole } from "@/lib/auth/dal";
import { getActiveSemester } from "@/lib/data/period";
import { SUBJECT_GROUP } from "@/lib/labels";
import { prisma } from "@/lib/prisma";
import { subjectStyle } from "@/lib/subjects";
import { CARD_TONES } from "@/lib/tones";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Mata Pelajaran" };

const GROUP_SLUG: Record<SubjectGroup, string> = { UMUM: "umum", KEJURUAN: "kejuruan", MUATAN_LOKAL: "muatan-lokal", PILIHAN: "pilihan" };
const GROUP_BY_SLUG = new Map(Object.entries(GROUP_SLUG).map(([group, slug]) => [slug, group as SubjectGroup]));

export default async function SubjectsPage({ searchParams }: PageProps<"/kurikulum/mapel">) {
  await requireRole("KURIKULUM");
  const params = await searchParams;
  const q = typeof params.q === "string" ? params.q.trim().slice(0, 60) : "";
  const groupSlug = typeof params.kelompok === "string" ? params.kelompok : "";
  const group = GROUP_BY_SLUG.get(groupSlug);
  const semester = await getActiveSemester();

  const search: Prisma.SubjectWhereInput = q ? { OR: [{ name: { contains: q, mode: "insensitive" } }, { code: { contains: q, mode: "insensitive" } }] } : {};
  const [subjects, counts] = await Promise.all([
    prisma.subject.findMany({
      where: { AND: [search, group ? { group } : {}] },
      orderBy: [{ isActive: "desc" }, { group: "asc" }, { name: "asc" }],
      select: {
        id: true,
        code: true,
        name: true,
        group: true,
        isActive: true,
        _count: { select: { learningOutcomes: true, courses: { where: { semesterId: semester?.id ?? "" } } } },
      },
    }),
    prisma.subject.groupBy({ by: ["group"], where: search, _count: { _all: true } }),
  ]);
  const countOf = new Map(counts.map((c) => [c.group, c._count._all]));
  const total = counts.reduce((sum, c) => sum + c._count._all, 0);
  const chips = [
    { slug: "", label: "Semua", count: total },
    ...Object.entries(GROUP_SLUG).map(([g, slug]) => ({ slug, label: SUBJECT_GROUP[g as SubjectGroup], count: countOf.get(g as SubjectGroup) ?? 0 })),
  ];

  return (
    <>
      <PageHeader
        title="Mata Pelajaran"
        description="Daftar mapel sekolah dan tujuan pembelajarannya. Mapel yang aktif bisa dipakai di struktur kurikulum dan penugasan guru."
        actions={
          <ButtonLink href="/kurikulum/mapel/baru">
            <Plus aria-hidden />
            Tambah mapel
          </ButtonLink>
        }
      />

      <Card className="mb-6">
        <Form action="/kurikulum/mapel" className="flex flex-col gap-3 sm:flex-row">
          {group && <input type="hidden" name="kelompok" value={groupSlug} />}
          <div className="min-w-0 flex-1">
            <Input name="q" defaultValue={q} icon={Search} placeholder="Cari nama atau kode mapel" aria-label="Cari mapel" />
          </div>
          <Button type="submit" variant="inverted" size="field">
            Cari
          </Button>
        </Form>
        <nav aria-label="Saring menurut kelompok" className="mt-4 flex flex-wrap gap-2">
          {chips.map((chip) => {
            const active = (group ? groupSlug : "") === chip.slug;
            const href = `/kurikulum/mapel?${new URLSearchParams({ ...(q && { q }), ...(chip.slug && { kelompok: chip.slug }) })}`;
            return (
              <Link
                key={chip.slug || "semua"}
                href={href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "inline-flex max-w-full flex-wrap items-center gap-x-2 gap-y-1 rounded-lg px-3.5 py-2 text-sm font-medium transition",
                  active ? "bg-ink text-white" : "bg-canvas text-ink-soft hover:bg-primary-50 hover:text-primary-700",
                )}
              >
                {chip.label}
                <span className={cn("rounded-md px-1.5 py-0.5 text-xs tabular-nums", active ? "bg-white/15" : "bg-white")}>{chip.count}</span>
              </Link>
            );
          })}
        </nav>
      </Card>

      {subjects.length === 0 ? (
        <Card>
          <EmptyState pose="thinking" title="Tidak ada mapel yang cocok" description="Coba kata kunci lain atau tambahkan mapel baru." />
        </Card>
      ) : (
        <ul className="grid grid-cols-1 gap-3 md:grid-cols-2">
          {subjects.map((subject) => {
            const { icon: Icon, tone } = subjectStyle(subject.code);
            return (
              <li key={subject.id}>
                <Link
                  href={`/kurikulum/mapel/${subject.id}`}
                  className={cn(
                    "group flex items-center gap-4 rounded-2xl bg-white p-4 shadow-card transition hover:ring-1 hover:ring-primary-200",
                    !subject.isActive && "opacity-70",
                  )}
                >
                  <span className={cn("grid size-12 shrink-0 place-items-center rounded-2xl", CARD_TONES[tone].tile)}>
                    <Icon className="size-[22px]" aria-hidden />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="flex items-center gap-2">
                      <span className="wrap-break-word font-display font-bold">{subject.name}</span>
                      {!subject.isActive && <Badge tone="slate">Nonaktif</Badge>}
                    </span>
                    <span className="mt-0.5 block wrap-break-word text-xs text-ink-muted">
                      {subject.code} · {SUBJECT_GROUP[subject.group]} · {subject._count.learningOutcomes} TP · {subject._count.courses} kelas semester ini
                    </span>
                  </span>
                  <ChevronRight className="size-5 shrink-0 text-ink-muted transition group-hover:translate-x-0.5" aria-hidden />
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </>
  );
}
