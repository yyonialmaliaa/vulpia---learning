import { ChevronLeft, ChevronRight, FileUp, Search, UserPlus } from "lucide-react";
import type { Metadata } from "next";
import Form from "next/form";
import Link from "next/link";
import { Avatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button, ButtonLink } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { Input, Select } from "@/components/ui/input";
import { PageHeader } from "@/components/ui/page-header";
import type { Prisma } from "@/generated/prisma/client";
import { accountStatus } from "@/lib/admin/users";
import { requireRole } from "@/lib/auth/dal";
import { ROLE_META, ROLE_ORDER, sortRoles, type Role } from "@/lib/auth/roles";
import { getActiveSemester } from "@/lib/data/period";
import { timeAgo } from "@/lib/datetime";
import { prisma } from "@/lib/prisma";
import { cn, formatNumber } from "@/lib/utils";

export const metadata: Metadata = { title: "Pengguna" };

const PAGE_SIZE = 20;

const STATUS_FILTERS: Record<string, { label: string; where: Prisma.UserWhereInput }> = {
  aktif: { label: "Aktif", where: { isActive: true } },
  nonaktif: { label: "Nonaktif", where: { isActive: false } },
  "belum-masuk": { label: "Belum pernah masuk", where: { isActive: true, lastLoginAt: null } },
  "ganti-password": { label: "Wajib ganti password", where: { isActive: true, mustChangePassword: true } },
};

const ROLE_BY_SLUG = new Map(ROLE_ORDER.map((role) => [ROLE_META[role].slug, role]));
const ROLE_FILTERS: Role[] = ["SISWA", "GURU", "KURIKULUM", "KEPALA_SEKOLAH", "ADMIN"];

const text = (value: string | string[] | undefined) => (typeof value === "string" ? value.trim() : "");

export default async function UsersPage({ searchParams }: PageProps<"/admin/pengguna">) {
  await requireRole("ADMIN");
  const params = await searchParams;
  const q = text(params.q).slice(0, 60);
  const roleSlug = text(params.peran);
  const role = ROLE_BY_SLUG.get(roleSlug);
  const status = STATUS_FILTERS[text(params.status)] ? text(params.status) : "";
  const page = Math.max(1, Number.parseInt(text(params.hal), 10) || 1);

  const base: Prisma.UserWhereInput = {
    AND: [
      q
        ? {
            OR: [{ name: { contains: q, mode: "insensitive" } }, { username: { contains: q.toLowerCase() } }, { nomorInduk: { contains: q } }],
          }
        : {},
      status ? STATUS_FILTERS[status].where : {},
    ],
  };
  const where: Prisma.UserWhereInput = role ? { AND: [base, { roles: { has: role } }] } : base;

  const semester = await getActiveSemester();
  const [users, total, allCount, roleCounts] = await Promise.all([
    prisma.user.findMany({
      where,
      orderBy: [{ isActive: "desc" }, { name: "asc" }],
      skip: (page - 1) * PAGE_SIZE,
      take: PAGE_SIZE,
      select: {
        id: true,
        name: true,
        username: true,
        nomorInduk: true,
        roles: true,
        isActive: true,
        mustChangePassword: true,
        lastLoginAt: true,
        student: {
          select: {
            enrollments: { where: { academicYearId: semester?.academicYearId ?? "" }, select: { classGroup: { select: { name: true } } } },
          },
        },
      },
    }),
    prisma.user.count({ where }),
    prisma.user.count({ where: base }),
    Promise.all(ROLE_FILTERS.map((r) => prisma.user.count({ where: { AND: [base, { roles: { has: r } }] } }))),
  ]);
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  const hrefWith = (changes: Record<string, string | number | undefined>) => {
    const next = new URLSearchParams();
    const merged = { q, peran: roleSlug && role ? roleSlug : "", status, hal: "", ...changes };
    for (const [key, value] of Object.entries(merged)) if (value) next.set(key, String(value));
    const query = next.toString();
    return query ? `/admin/pengguna?${query}` : "/admin/pengguna";
  };

  const chips = [
    { key: "", label: "Semua", count: allCount },
    ...ROLE_FILTERS.map((r, i) => ({ key: ROLE_META[r].slug, label: ROLE_META[r].label, count: roleCounts[i] })),
  ];

  return (
    <>
      <PageHeader
        title="Pengguna"
        description="Buat akun warga sekolah, atur perannya, bantu reset password, dan nonaktifkan akun yang tidak dipakai lagi."
        actions={
          <>
            <ButtonLink href="/admin/pengguna/impor" variant="outline">
              <FileUp aria-hidden />
              Impor dari CSV
            </ButtonLink>
            <ButtonLink href="/admin/pengguna/baru">
              <UserPlus aria-hidden />
              Tambah pengguna
            </ButtonLink>
          </>
        }
      />

      <Card className="mb-6">
        <Form action="/admin/pengguna" className="flex flex-col gap-3 md:flex-row">
          {role && <input type="hidden" name="peran" value={roleSlug} />}
          <div className="min-w-0 flex-1">
            <Input name="q" defaultValue={q} icon={Search} placeholder="Cari nama, username, atau nomor induk" aria-label="Cari pengguna" />
          </div>
          <div className="md:w-60">
            <Select name="status" defaultValue={status} aria-label="Status akun">
              <option value="">Semua status</option>
              {Object.entries(STATUS_FILTERS).map(([key, filter]) => (
                <option key={key} value={key}>
                  {filter.label}
                </option>
              ))}
            </Select>
          </div>
          <Button type="submit" variant="inverted" size="field">
            Cari
          </Button>
        </Form>

        <nav aria-label="Saring menurut peran" className="mt-4 flex flex-wrap gap-2">
          {chips.map((chip) => {
            const active = (role ? roleSlug : "") === chip.key;
            return (
              <Link
                key={chip.key || "semua"}
                href={hrefWith({ peran: chip.key })}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "inline-flex max-w-full flex-wrap items-center gap-x-2 gap-y-1 rounded-lg px-3.5 py-2 text-sm font-medium transition",
                  active ? "bg-ink text-white" : "bg-canvas text-ink-soft hover:bg-primary-50 hover:text-primary-700",
                )}
              >
                {chip.label}
                <span className={cn("rounded-md px-1.5 py-0.5 text-xs tabular-nums", active ? "bg-white/15" : "bg-white")}>{formatNumber(chip.count)}</span>
              </Link>
            );
          })}
        </nav>
      </Card>

      <Card padding="none">
        <div className="flex items-center justify-between gap-3 px-5 pt-5 sm:px-6">
          <p className="text-sm text-ink-soft">
            <span className="font-display font-bold text-ink">{formatNumber(total)}</span> pengguna
            {q && (
              <>
                {" "}
                untuk pencarian <span className="font-semibold text-ink">&ldquo;{q}&rdquo;</span>
              </>
            )}
          </p>
          {(q || status || role) && (
            <Link href="/admin/pengguna" className="text-sm font-semibold text-primary-600 hover:text-primary-700">
              Hapus filter
            </Link>
          )}
        </div>

        {users.length === 0 ? (
          <div className="p-5 sm:p-6">
            <EmptyState pose="thinking" title="Tidak ada pengguna yang cocok" description="Coba kata kunci lain atau hapus filter." />
          </div>
        ) : (
          <>
            <table className="mt-4 hidden w-full text-sm md:table">
              <thead>
                <tr className="border-b border-line text-left text-[11px] text-ink-muted">
                  <th scope="col" className="py-3 pr-4 pl-6 font-bold">
                    Nama
                  </th>
                  <th scope="col" className="py-3 pr-4 font-bold">
                    Peran
                  </th>
                  <th scope="col" className="py-3 pr-4 font-bold">
                    Status
                  </th>
                  <th scope="col" className="py-3 pr-4 font-bold">
                    Terakhir masuk
                  </th>
                  <th scope="col" className="py-3 pr-6 text-right font-bold">
                    <span className="sr-only">Aksi</span>
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {users.map((user) => {
                  const state = accountStatus(user);
                  const className = user.student?.enrollments[0]?.classGroup.name;
                  return (
                    <tr key={user.id} className={cn("transition hover:bg-canvas/70", !user.isActive && "text-ink-muted")}>
                      <td className="py-3 pr-4 pl-6">
                        <div className="flex items-center gap-3">
                          <Avatar name={user.name} size="sm" />
                          <div className="min-w-0">
                            <p className="wrap-break-word font-semibold text-ink">{user.name}</p>
                            <p className="wrap-anywhere text-xs text-ink-muted">{[`@${user.username}`, user.nomorInduk, className].filter(Boolean).join(" · ")}</p>
                          </div>
                        </div>
                      </td>
                      <td className="py-3 pr-4">
                        <div className="flex flex-wrap gap-1">
                          {sortRoles(user.roles).map((r) => (
                            <Badge key={r} tone="outline">
                              {ROLE_META[r].label}
                            </Badge>
                          ))}
                        </div>
                      </td>
                      <td className="py-3 pr-4">
                        <Badge tone={state.tone}>{state.label}</Badge>
                      </td>
                      <td className="py-3 pr-4 text-xs text-ink-soft">{user.lastLoginAt ? timeAgo(user.lastLoginAt) : "Belum pernah"}</td>
                      <td className="py-3 pr-6 text-right">
                        <Link
                          href={`/admin/pengguna/${user.id}`}
                          className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-sm font-semibold text-primary-700 transition-colors hover:bg-primary-50"
                        >
                          Kelola
                          <span className="sr-only"> {user.name}</span>
                          <ChevronRight className="size-3.5" aria-hidden />
                        </Link>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>

            <ul className="mt-3 divide-y divide-line md:hidden">
              {users.map((user) => {
                const state = accountStatus(user);
                return (
                  <li key={user.id}>
                    <Link href={`/admin/pengguna/${user.id}`} className="flex items-center gap-3 px-5 py-3.5 transition hover:bg-canvas/70">
                      <Avatar name={user.name} size="sm" />
                      <span className="min-w-0 flex-1">
                        <span className="block wrap-break-word text-sm font-semibold">{user.name}</span>
                        <span className="block wrap-break-word text-xs text-ink-muted">
                          {sortRoles(user.roles)
                            .map((r) => ROLE_META[r].label)
                            .join(", ")}
                          {user.nomorInduk && ` · ${user.nomorInduk}`}
                        </span>
                        <Badge tone={state.tone} className="mt-1.5">
                          {state.label}
                        </Badge>
                      </span>
                      <ChevronRight className="size-5 shrink-0 text-ink-muted" aria-hidden />
                    </Link>
                  </li>
                );
              })}
            </ul>
          </>
        )}

        {pages > 1 && (
          <nav aria-label="Halaman daftar pengguna" className="flex items-center justify-between gap-3 border-t border-line px-5 py-4 sm:px-6">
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
        )}
        {pages <= 1 && <div className="h-3" />}
      </Card>
    </>
  );
}
