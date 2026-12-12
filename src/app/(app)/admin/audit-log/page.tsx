import { ChevronLeft, ChevronRight, CircleCheck, CircleX, Search } from "lucide-react";
import type { Metadata } from "next";
import Form from "next/form";
import { Badge } from "@/components/ui/badge";
import { Button, ButtonLink } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { FilterChips } from "@/components/ui/filter-chips";
import { Input, Label, Select } from "@/components/ui/input";
import { PageHeader } from "@/components/ui/page-header";
import type { Prisma } from "@/generated/prisma/client";
import { requireRole } from "@/lib/auth/dal";
import { isRole, ROLE_META, ROLE_ORDER } from "@/lib/auth/roles";
import { formatDateTime, parseWibDateTime } from "@/lib/datetime";
import { prisma } from "@/lib/prisma";
import { describeDevice } from "@/lib/user-agent";

export const metadata: Metadata = { title: "Audit Log" };

const PAGE_SIZE = 40;
const GROUP_LABEL: Record<string, string> = {
  grade: "Nilai",
  grading: "Bobot nilai",
  submission: "Pengumpulan",
  assessment: "Kuis dan ujian",
  exam: "Jadwal ujian",
  module: "Modul ajar",
  report: "Laporan akademik",
  user: "Pengguna",
  settings: "Pengaturan",
  academic_year: "Tahun ajaran",
  semester: "Semester",
  schedule: "Jadwal pelajaran",
  subject: "Mata pelajaran",
  ticket: "Laporan kendala",
  data: "Ekspor data",
  assignment: "Tugas",
  material: "Materi",
};
const FAILURE_REASON: Record<string, string> = { invalid_credentials: "Password salah", inactive: "Akun nonaktif", rate_limited: "Diblokir sementara" };

const text = (value: string | string[] | undefined) => (typeof value === "string" ? value.trim() : "");

export default async function AuditLogPage({ searchParams }: PageProps<"/admin/audit-log">) {
  await requireRole("ADMIN");
  const query = await searchParams;
  const tab = query.tab === "login" ? "login" : "data";
  const page = Math.max(1, Number(text(query.halaman)) || 1);
  const q = text(query.q);
  const from = text(query.dari) ? parseWibDateTime(`${text(query.dari)}T00:00`) : null;
  const toDay = text(query.sampai) ? parseWibDateTime(`${text(query.sampai)}T00:00`) : null;
  const to = toDay ? new Date(toDay.getTime() + 86_400_000) : null;
  const createdAt = from || to ? { ...(from ? { gte: from } : {}), ...(to ? { lt: to } : {}) } : undefined;

  const params = (changes: Record<string, string>) => {
    const next = new URLSearchParams(
      Object.entries({ ...Object.fromEntries(Object.entries(query).filter(([, v]) => typeof v === "string")), ...changes }) as [string, string][],
    );
    for (const [k, v] of [...next]) if (!v) next.delete(k);
    return `/admin/audit-log?${next}`;
  };

  return (
    <>
      <PageHeader
        title="Audit Log"
        description="Riwayat perubahan data penting dan aktivitas login. Catatan ini tidak bisa diubah atau dihapus dari aplikasi."
      />
      <div className="mb-5">
        <FilterChips
          label="Jenis log"
          surface="white"
          chips={[
            { key: "data", label: "Perubahan data", href: "/admin/audit-log", active: tab === "data" },
            { key: "login", label: "Riwayat login", href: "/admin/audit-log?tab=login", active: tab === "login" },
          ]}
        />
      </div>
      {tab === "data" ? (
        <DataLog query={query} q={q} createdAt={createdAt} page={page} params={params} />
      ) : (
        <LoginLog query={query} q={q} createdAt={createdAt} page={page} params={params} />
      )}
    </>
  );
}

type LogProps = {
  query: Record<string, string | string[] | undefined>;
  q: string;
  createdAt: Prisma.DateTimeFilter | undefined;
  page: number;
  params: (changes: Record<string, string>) => string;
};

function Pager({ page, total, params }: { page: number; total: number; params: LogProps["params"] }) {
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  if (pages === 1) return null;
  return (
    <nav aria-label="Halaman log" className="mt-4 flex items-center justify-between gap-3">
      <p className="text-sm text-ink-muted">
        Halaman {page} dari {pages} · {total} catatan
      </p>
      <div className="flex gap-2">
        {page > 1 && (
          <ButtonLink href={params({ halaman: String(page - 1) })} variant="outline" size="sm">
            <ChevronLeft aria-hidden />
            Sebelumnya
          </ButtonLink>
        )}
        {page < pages && (
          <ButtonLink href={params({ halaman: String(page + 1) })} variant="outline" size="sm">
            Berikutnya
            <ChevronRight aria-hidden />
          </ButtonLink>
        )}
      </div>
    </nav>
  );
}

function DateFields({ query }: { query: LogProps["query"] }) {
  return (
    <>
      <div className="sm:w-40">
        <Label htmlFor="dari">Dari</Label>
        <Input id="dari" name="dari" type="date" defaultValue={text(query.dari)} />
      </div>
      <div className="sm:w-40">
        <Label htmlFor="sampai">Sampai</Label>
        <Input id="sampai" name="sampai" type="date" defaultValue={text(query.sampai)} />
      </div>
    </>
  );
}

async function DataLog({ query, q, createdAt, page, params }: LogProps) {
  const group = text(query.aksi);
  const role = text(query.peran);
  const where: Prisma.AuditLogWhereInput = {
    ...(q ? { summary: { contains: q, mode: "insensitive" } } : {}),
    ...(group ? { action: { startsWith: `${group}.` } } : {}),
    ...(isRole(role) ? { actorRole: role } : {}),
    ...(createdAt ? { createdAt } : {}),
  };
  const [rows, total, actions] = await Promise.all([
    prisma.auditLog.findMany({
      where,
      orderBy: { createdAt: "desc" },
      skip: (page - 1) * PAGE_SIZE,
      take: PAGE_SIZE,
      select: {
        id: true,
        action: true,
        entityType: true,
        summary: true,
        metadata: true,
        ipAddress: true,
        createdAt: true,
        actorRole: true,
        actor: { select: { name: true } },
      },
    }),
    prisma.auditLog.count({ where }),
    prisma.auditLog.findMany({ distinct: ["action"], select: { action: true } }),
  ]);
  const groups = [...new Set(actions.map((a) => a.action.split(".")[0]))].sort((a, b) => (GROUP_LABEL[a] ?? a).localeCompare(GROUP_LABEL[b] ?? b));

  return (
    <>
      <Form action="/admin/audit-log" className="mb-5 flex flex-col gap-3 rounded-2xl bg-white p-4 shadow-card sm:flex-row sm:flex-wrap sm:items-end">
        <div className="min-w-0 flex-1 sm:min-w-56">
          <Label htmlFor="q">Cari</Label>
          <Input id="q" name="q" icon={Search} defaultValue={q} placeholder="Nama, mapel, atau kata kunci" />
        </div>
        <div className="sm:w-48">
          <Label htmlFor="aksi">Jenis</Label>
          <Select id="aksi" name="aksi" defaultValue={group}>
            <option value="">Semua</option>
            {groups.map((g) => (
              <option key={g} value={g}>
                {GROUP_LABEL[g] ?? g}
              </option>
            ))}
          </Select>
        </div>
        <div className="sm:w-44">
          <Label htmlFor="peran">Peran</Label>
          <Select id="peran" name="peran" defaultValue={role}>
            <option value="">Semua</option>
            {ROLE_ORDER.map((r) => (
              <option key={r} value={r}>
                {ROLE_META[r].label}
              </option>
            ))}
          </Select>
        </div>
        <DateFields query={query} />
        <Button type="submit" variant="inverted" size="field">
          Terapkan
        </Button>
      </Form>
      {rows.length === 0 ? (
        <Card>
          <EmptyState pose="thinking" title="Tidak ada catatan yang cocok" />
        </Card>
      ) : (
        <Card padding="none">
          <ol className="divide-y divide-line">
            {rows.map((row) => (
              <li key={row.id} className="flex flex-col gap-1.5 px-5 py-3.5 sm:flex-row sm:items-start sm:gap-4 sm:px-6">
                <time className="w-32 shrink-0 text-xs text-ink-muted tabular-nums sm:pt-0.5">{formatDateTime(row.createdAt)}</time>
                <div className="min-w-0 flex-1">
                  <p className="text-sm">{row.summary}</p>
                  <p className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-ink-muted">
                    <span className="font-semibold text-ink-soft">{row.actor?.name ?? "Sistem"}</span>
                    {row.actorRole && <Badge tone="outline">{ROLE_META[row.actorRole].label}</Badge>}
                    <code className="rounded bg-canvas px-1.5 py-0.5 text-[11px]">{row.action}</code>
                    {row.ipAddress && <span>IP {row.ipAddress}</span>}
                  </p>
                  {row.metadata !== null && (
                    <details className="mt-1.5 text-xs">
                      <summary className="cursor-pointer font-semibold text-primary-700">Rincian</summary>
                      <pre className="mt-1 max-h-48 overflow-auto rounded-xl bg-canvas p-3 text-[11px] leading-relaxed whitespace-pre-wrap">
                        {JSON.stringify(row.metadata, null, 2)}
                      </pre>
                    </details>
                  )}
                </div>
              </li>
            ))}
          </ol>
        </Card>
      )}
      <Pager page={page} total={total} params={params} />
    </>
  );
}

async function LoginLog({ query, q, createdAt, page, params }: LogProps) {
  const status = text(query.status);
  const where: Prisma.LoginEventWhereInput = {
    ...(q ? { OR: [{ identifier: { contains: q, mode: "insensitive" } }, { user: { name: { contains: q, mode: "insensitive" } } }] } : {}),
    ...(status === "gagal" ? { success: false } : status === "berhasil" ? { success: true } : {}),
    ...(createdAt ? { createdAt } : {}),
  };
  const [rows, total] = await Promise.all([
    prisma.loginEvent.findMany({
      where,
      orderBy: { createdAt: "desc" },
      skip: (page - 1) * PAGE_SIZE,
      take: PAGE_SIZE,
      select: { id: true, identifier: true, success: true, reason: true, ipAddress: true, userAgent: true, createdAt: true, user: { select: { name: true } } },
    }),
    prisma.loginEvent.count({ where }),
  ]);
  return (
    <>
      <Form action="/admin/audit-log" className="mb-5 flex flex-col gap-3 rounded-2xl bg-white p-4 shadow-card sm:flex-row sm:flex-wrap sm:items-end">
        <input type="hidden" name="tab" value="login" />
        <div className="min-w-0 flex-1 sm:min-w-56">
          <Label htmlFor="q">Cari</Label>
          <Input id="q" name="q" icon={Search} defaultValue={q} placeholder="Nama atau username" />
        </div>
        <div className="sm:w-40">
          <Label htmlFor="status">Hasil</Label>
          <Select id="status" name="status" defaultValue={status}>
            <option value="">Semua</option>
            <option value="berhasil">Berhasil</option>
            <option value="gagal">Gagal</option>
          </Select>
        </div>
        <DateFields query={query} />
        <Button type="submit" variant="inverted" size="field">
          Terapkan
        </Button>
      </Form>
      {rows.length === 0 ? (
        <Card>
          <EmptyState pose="thinking" title="Tidak ada riwayat login yang cocok" />
        </Card>
      ) : (
        <Card padding="none">
          <ol className="divide-y divide-line">
            {rows.map((row) => (
              <li key={row.id} className="flex items-center gap-3 px-5 py-3 sm:px-6">
                {row.success ? (
                  <CircleCheck className="size-5 shrink-0 text-secondary-600" aria-hidden />
                ) : (
                  <CircleX className="size-5 shrink-0 text-red-500" aria-hidden />
                )}
                <div className="min-w-0 flex-1">
                  <p className="wrap-break-word text-sm font-semibold">{row.user?.name ?? row.identifier}</p>
                  <p className="wrap-anywhere text-xs text-ink-muted">
                    {row.identifier} · {describeDevice(row.userAgent)} · {formatDateTime(row.createdAt)}
                    {row.ipAddress && ` · IP ${row.ipAddress}`}
                  </p>
                </div>
                <Badge tone={row.success ? "lime" : "red"} className="shrink-0">
                  {row.success ? "Berhasil" : (FAILURE_REASON[row.reason ?? ""] ?? "Gagal")}
                </Badge>
              </li>
            ))}
          </ol>
        </Card>
      )}
      <Pager page={page} total={total} params={params} />
    </>
  );
}
