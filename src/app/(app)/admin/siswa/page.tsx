import { ChevronLeft, ChevronRight, Search } from "lucide-react";
import type { Metadata } from "next";
import Form from "next/form";
import Link from "next/link";
import { Avatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button, ButtonLink } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { FilterChips } from "@/components/ui/filter-chips";
import { Input, Select } from "@/components/ui/input";
import { PageHeader } from "@/components/ui/page-header";
import type { Prisma, StudentStatus } from "@/generated/prisma/client";
import { requireRole } from "@/lib/auth/dal";
import { getActiveSemester } from "@/lib/data/period";
import { STUDENT_STATUS } from "@/lib/labels";
import { prisma } from "@/lib/prisma";
import { cn, formatNumber } from "@/lib/utils";

export const metadata: Metadata = { title: "Data Siswa" };

const PAGE_SIZE = 20;
const STATUS_SLUG: Record<StudentStatus, string> = { AKTIF: "aktif", LULUS: "lulus", PINDAH: "pindah", KELUAR: "keluar" };
const STATUS_BY_SLUG = new Map(Object.entries(STATUS_SLUG).map(([s, slug]) => [slug, s as StudentStatus]));
const text = (value: string | string[] | undefined) => (typeof value === "string" ? value.trim() : "");

export default async function StudentsPage({ searchParams }: PageProps<"/admin/siswa">) {
  await requireRole("ADMIN");
  const params = await searchParams;
  const q = text(params.q).slice(0, 60);
  const statusSlug = text(params.status);
  const status = STATUS_BY_SLUG.get(statusSlug);
  const rombel = text(params.rombel);
  const page = Math.max(1, Number.parseInt(text(params.hal), 10) || 1);
  const semester = await getActiveSemester();
  const yearId = semester?.academicYearId ?? "";

  const search: Prisma.StudentWhereInput = q
    ? {
        OR: [{ user: { name: { contains: q, mode: "insensitive" } } }, { user: { nomorInduk: { contains: q } } }, { nisn: { contains: q } }],
      }
    : {};
  const byRombel: Prisma.StudentWhereInput =
    rombel === "tanpa" ? { enrollments: { none: { academicYearId: yearId } } } : rombel ? { enrollments: { some: { classGroupId: rombel } } } : {};
  const where: Prisma.StudentWhereInput = { AND: [search, byRombel, status ? { status } : {}] };

  const [students, total, statusCounts, groups] = await Promise.all([
    prisma.student.findMany({
      where,
      orderBy: { user: { name: "asc" } },
      skip: (page - 1) * PAGE_SIZE,
      take: PAGE_SIZE,
      select: {
        id: true,
        nisn: true,
        entryYear: true,
        status: true,
        user: { select: { name: true, nomorInduk: true } },
        enrollments: { where: { academicYearId: yearId }, select: { classGroup: { select: { name: true } } } },
      },
    }),
    prisma.student.count({ where }),
    prisma.student.groupBy({ by: ["status"], where: { AND: [search, byRombel] }, _count: { _all: true } }),
    prisma.classGroup.findMany({ where: { academicYearId: yearId }, orderBy: [{ gradeLevel: "asc" }, { name: "asc" }], select: { id: true, name: true } }),
  ]);
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const countOf = new Map(statusCounts.map((c) => [c.status, c._count._all]));

  const hrefWith = (changes: Record<string, string | number>) => {
    const merged = { q, status: status ? statusSlug : "", rombel, hal: "", ...changes };
    const query = new URLSearchParams(
      Object.entries(merged)
        .filter(([, v]) => v !== "" && v !== undefined)
        .map(([k, v]) => [k, String(v)]),
    );
    return query.size ? `/admin/siswa?${query}` : "/admin/siswa";
  };

  return (
    <>
      <PageHeader title="Data Siswa" description="Biodata siswa, data wali, dan status kesiswaan. Nama dan NIS untuk masuk diubah lewat menu Pengguna." />

      <Card className="mb-6">
        <Form action="/admin/siswa" className="flex flex-col gap-3 md:flex-row">
          {status && <input type="hidden" name="status" value={statusSlug} />}
          <div className="min-w-0 flex-1">
            <Input name="q" defaultValue={q} icon={Search} placeholder="Cari nama, NIS, atau NISN" aria-label="Cari siswa" />
          </div>
          <div className="md:w-56">
            <Select name="rombel" defaultValue={rombel} aria-label="Rombel">
              <option value="">Semua rombel</option>
              <option value="tanpa">Belum punya rombel</option>
              {groups.map((g) => (
                <option key={g.id} value={g.id}>
                  {g.name}
                </option>
              ))}
            </Select>
          </div>
          <Button type="submit" variant="inverted" size="field">
            Cari
          </Button>
        </Form>
        <div className="mt-4">
          <FilterChips
            label="Saring menurut status"
            chips={[
              { key: "", label: "Semua", count: statusCounts.reduce((sum, c) => sum + c._count._all, 0), href: hrefWith({ status: "" }), active: !status },
              ...Object.entries(STATUS_SLUG).map(([s, slug]) => ({
                key: slug,
                label: STUDENT_STATUS[s as StudentStatus].label,
                count: countOf.get(s as StudentStatus) ?? 0,
                href: hrefWith({ status: slug }),
                active: statusSlug === slug,
              })),
            ]}
          />
        </div>
      </Card>

      <Card padding="none">
        <p className="px-5 pt-5 text-sm text-ink-soft sm:px-6">
          <span className="font-display font-bold text-ink">{formatNumber(total)}</span> siswa
        </p>
        {students.length === 0 ? (
          <div className="p-5 sm:p-6">
            <EmptyState pose="thinking" title="Tidak ada siswa yang cocok" description="Coba kata kunci atau filter lain." />
          </div>
        ) : (
          <ul className="mt-3 divide-y divide-line">
            {students.map((student) => {
              const className = student.enrollments[0]?.classGroup.name;
              return (
                <li key={student.id}>
                  <Link href={`/admin/siswa/${student.id}`} className="flex items-center gap-3 px-5 py-3.5 transition hover:bg-canvas/70 sm:px-6">
                    <Avatar name={student.user.name} size="sm" />
                    <span className="min-w-0 flex-1">
                      <span className="block wrap-break-word text-sm font-semibold">{student.user.name}</span>
                      <span className="block wrap-break-word text-xs text-ink-muted">
                        NIS {student.user.nomorInduk ?? "-"}
                        {student.nisn && ` · NISN ${student.nisn}`}
                        {student.entryYear && ` · Angkatan ${student.entryYear}`}
                      </span>
                    </span>
                    <span className="hidden w-28 shrink-0 text-sm sm:block">
                      {className ?? <span className="text-xs text-tertiary-800">Belum ada rombel</span>}
                    </span>
                    <Badge tone={STUDENT_STATUS[student.status].tone} className={cn("shrink-0", student.status === "AKTIF" && "hidden sm:inline-flex")}>
                      {STUDENT_STATUS[student.status].label}
                    </Badge>
                    <ChevronRight className="size-5 shrink-0 text-ink-muted" aria-hidden />
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
        {pages > 1 ? (
          <nav aria-label="Halaman data siswa" className="flex items-center justify-between gap-3 border-t border-line px-5 py-4 sm:px-6">
            {page > 1 ? (
              <ButtonLink href={hrefWith({ hal: page - 1 })} variant="outline" size="sm">
                <ChevronLeft aria-hidden />
                Sebelumnya
              </ButtonLink>
            ) : (
              <span />
            )}
            <p className="text-sm text-ink-soft">
              Halaman {page} dari {pages}
            </p>
            {page < pages ? (
              <ButtonLink href={hrefWith({ hal: page + 1 })} variant="outline" size="sm">
                Berikutnya
                <ChevronRight aria-hidden />
              </ButtonLink>
            ) : (
              <span />
            )}
          </nav>
        ) : (
          <div className="h-3" />
        )}
      </Card>
    </>
  );
}
