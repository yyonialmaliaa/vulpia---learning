import { ChevronRight, Search } from "lucide-react";
import type { Metadata } from "next";
import Form from "next/form";
import Link from "next/link";
import { Avatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { FilterChips } from "@/components/ui/filter-chips";
import { Input } from "@/components/ui/input";
import { PageHeader } from "@/components/ui/page-header";
import type { Prisma } from "@/generated/prisma/client";
import { requireRole } from "@/lib/auth/dal";
import { getActiveSemester } from "@/lib/data/period";
import { prisma } from "@/lib/prisma";

export const metadata: Metadata = { title: "Data Guru" };

export default async function TeachersPage({ searchParams }: PageProps<"/admin/guru">) {
  await requireRole("ADMIN");
  const params = await searchParams;
  const q = typeof params.q === "string" ? params.q.trim().slice(0, 60) : "";
  const employment = typeof params.status === "string" ? params.status : "";
  const semester = await getActiveSemester();

  const search: Prisma.TeacherWhereInput = q
    ? { OR: [{ user: { name: { contains: q, mode: "insensitive" } } }, { user: { nomorInduk: { contains: q } } }, { nuptk: { contains: q } }] }
    : {};
  const [teachers, statuses] = await Promise.all([
    prisma.teacher.findMany({
      where: { AND: [search, employment ? { employmentStatus: employment } : {}] },
      orderBy: [{ user: { isActive: "desc" } }, { user: { name: "asc" } }],
      select: {
        id: true,
        position: true,
        employmentStatus: true,
        user: { select: { name: true, nomorInduk: true, isActive: true } },
        _count: { select: { courses: { where: { semesterId: semester?.id ?? "" } } } },
        homeroomClasses: { where: { academicYearId: semester?.academicYearId ?? "" }, select: { name: true } },
      },
    }),
    prisma.teacher.groupBy({ by: ["employmentStatus"], where: search, _count: { _all: true }, orderBy: { employmentStatus: "asc" } }),
  ]);
  const href = (status: string) => `/admin/guru?${new URLSearchParams({ ...(q && { q }), ...(status && { status }) })}`;

  return (
    <>
      <PageHeader
        title="Data Guru"
        description="Data kepegawaian guru, kelas yang diampu semester ini, dan wali kelas. Penugasan mengajar diatur oleh Waka Kurikulum."
      />

      <Card className="mb-6">
        <Form action="/admin/guru" className="flex flex-col gap-3 sm:flex-row">
          {employment && <input type="hidden" name="status" value={employment} />}
          <div className="min-w-0 flex-1">
            <Input name="q" defaultValue={q} icon={Search} placeholder="Cari nama, NIP, atau NUPTK" aria-label="Cari guru" />
          </div>
          <Button type="submit" variant="inverted" size="field">
            Cari
          </Button>
        </Form>
        <div className="mt-4">
          <FilterChips
            label="Saring menurut status kepegawaian"
            chips={[
              { key: "", label: "Semua", count: statuses.reduce((sum, s) => sum + s._count._all, 0), href: href(""), active: !employment },
              ...statuses
                .filter((s) => s.employmentStatus)
                .map((s) => ({
                  key: s.employmentStatus!,
                  label: s.employmentStatus!,
                  count: s._count._all,
                  href: href(s.employmentStatus!),
                  active: employment === s.employmentStatus,
                })),
            ]}
          />
        </div>
      </Card>

      {teachers.length === 0 ? (
        <Card>
          <EmptyState pose="thinking" title="Tidak ada guru yang cocok" />
        </Card>
      ) : (
        <ul className="grid grid-cols-1 gap-3 md:grid-cols-2">
          {teachers.map((teacher) => (
            <li key={teacher.id}>
              <Link
                href={`/admin/guru/${teacher.id}`}
                className="group flex items-center gap-4 rounded-2xl bg-white p-4 shadow-card transition hover:ring-1 hover:ring-primary-200"
              >
                <Avatar name={teacher.user.name} size="md" />
                <span className="min-w-0 flex-1">
                  <span className="flex items-center gap-2">
                    <span className="wrap-break-word font-display font-bold">{teacher.user.name}</span>
                    {!teacher.user.isActive && <Badge tone="slate">Nonaktif</Badge>}
                  </span>
                  <span className="block wrap-break-word text-xs text-ink-muted">{teacher.position ?? "Jabatan belum diisi"}</span>
                  <span className="mt-1.5 flex flex-wrap gap-1.5">
                    {teacher.employmentStatus && <Badge tone="outline">{teacher.employmentStatus}</Badge>}
                    <Badge tone="slate">{teacher._count.courses} kelas</Badge>
                    {teacher.homeroomClasses[0] && <Badge tone="violet">Wali {teacher.homeroomClasses[0].name}</Badge>}
                  </span>
                </span>
                <ChevronRight className="size-5 shrink-0 text-ink-muted transition group-hover:translate-x-0.5" aria-hidden />
              </Link>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
