import {
  ArrowRight,
  CircleAlert,
  CircleCheck,
  Clock3,
  Database,
  DatabaseBackup,
  HardDrive,
  LifeBuoy,
  LogIn,
  ShieldAlert,
  UserRound,
  UsersRound,
} from "lucide-react";
import type { Metadata } from "next";
import { BarList } from "@/components/charts/bar-list";
import { ChartCard, DataTable } from "@/components/charts/chart-card";
import { ColumnChart } from "@/components/charts/column-chart";
import { DashboardColumns, HeroRow } from "@/components/dashboard/dashboard-layout";
import { GreetingRow } from "@/components/dashboard/greeting-row";
import { SetupChecklist } from "@/components/dashboard/setup-checklist";
import { PlanCard, PlanGrid, type PlanTone } from "@/components/dashboard/plan-card";
import { SpotlightCard } from "@/components/dashboard/spotlight-card";
import { TipCard } from "@/components/dashboard/tip-card";
import { Badge } from "@/components/ui/badge";
import { ButtonLink } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { SectionTitle } from "@/components/ui/section-title";
import { StatTile } from "@/components/ui/stat-tile";
import { requireRole } from "@/lib/auth/dal";
import { ROLE_META } from "@/lib/auth/roles";
import { getAdminDashboard } from "@/lib/data/admin-dashboard";
import { getAdminSetup } from "@/lib/data/setup";
import { formatShortDay, greeting, timeAgo } from "@/lib/datetime";
import { TICKET_STATUS } from "@/lib/labels";
import { ROLE_TIPS } from "@/lib/navigation";
import { cn, firstName, formatBytes, formatNumber } from "@/lib/utils";

export const metadata: Metadata = { title: "Dashboard Admin" };

const MASTER_TILES = [
  { key: "students", label: "Siswa aktif", dot: "bg-secondary-500" },
  { key: "teachers", label: "Guru", dot: "bg-primary-500" },
  { key: "classGroups", label: "Rombel", dot: "bg-tertiary-600" },
  { key: "subjects", label: "Mapel", dot: "bg-periwinkle-500" },
  { key: "majors", label: "Jurusan", dot: "bg-tertiary-400" },
] as const;

const TICKET_TONES: PlanTone[] = ["peach", "periwinkle"];

export default async function AdminDashboardPage() {
  const user = await requireRole("ADMIN");
  const [data, setup] = await Promise.all([getAdminDashboard(), getAdminSetup()]);
  const nextStep = setup.find((s) => !s.done && !s.optional);
  const now = new Date();
  const maxRole = Math.max(1, ...data.roles.map((r) => r.count));
  const dbHealthy = data.dbLatency < 400;
  const tickets = data.tickets.slice(0, 2);

  return (
    <div className="space-y-6">
      <GreetingRow
        name={user.name}
        title={`Halo, ${firstName(user.name)}!`}
        subtitle="Pantau akun, data induk, dan kondisi sistem di sini."
      />

      <SetupChecklist title="Persiapan sekolah" description="Ikuti urutan ini supaya guru dan siswa bisa mulai memakai Vulpia." steps={setup} />

      <HeroRow
        spotlight={
          nextStep ? (
            <SpotlightCard
              chip={greeting(now)}
              pose="teach"
              title="Sekolahmu belum siap dipakai"
              description={`Masih ada ${setup.filter((s) => !s.done && !s.optional).length} langkah persiapan. Berikutnya: ${nextStep.title.toLowerCase()}.`}
            >
              <ButtonLink href={nextStep.href} variant="inverted">
                Lanjutkan persiapan
                <ArrowRight aria-hidden />
              </ButtonLink>
            </SpotlightCard>
          ) : (
            <SpotlightCard
              chip={greeting(now)}
              pose={data.attentionCount + data.ticketOpen > 0 ? "wave" : "cheer"}
              title={data.attentionCount > 0 ? "Ada akun yang perlu ditangani" : "Semua akun dalam kondisi baik"}
              description={`${data.attentionCount} akun perlu ditindaklanjuti dan ${data.ticketOpen} laporan kendala masih terbuka.`}
            >
              <ButtonLink href="/admin/pengguna" variant="inverted">
                Kelola pengguna
                <ArrowRight aria-hidden />
              </ButtonLink>
              <ButtonLink href="/admin/laporan-kendala" variant="white">
                Laporan kendala
              </ButtonLink>
            </SpotlightCard>
          )
        }
        stats={
          <>
            <StatTile
              label="Pengguna aktif"
              value={formatNumber(data.activeUsers)}
              icon={UsersRound}
              tone="violet"
              hint={`Dari ${formatNumber(data.totalUsers)} akun, ${data.inactiveCount} nonaktif`}
            />
            <StatTile label="Perlu ditangani" value={data.attentionCount} icon={ShieldAlert} tone="peach" hint={`${data.neverLoggedIn} akun belum pernah login`} />
            <StatTile label="Login 7 hari" value={formatNumber(data.loginSuccess7)} icon={LogIn} tone="lime" hint={`${data.loginFailed7} percobaan gagal`} />
            <StatTile label="Laporan kendala" value={data.ticketOpen} icon={LifeBuoy} tone="periwinkle" hint={`${data.ticketInProgress} sedang diproses`} />
          </>
        }
      />

      <DashboardColumns
        main={
          <>
            <section aria-labelledby="laporan-kendala">
              <SectionTitle
                id="laporan-kendala"
                title="Perlu ditangani"
                description="Laporan kendala dari pengguna, prioritas tinggi lebih dulu"
                href="/admin/laporan-kendala"
                linkLabel="Semua"
              />
              <PlanGrid count={2}>
                {tickets.length === 0 ? (
                  <PlanCard
                    href="/admin/laporan-kendala"
                    tone="peach"
                    icon={LifeBuoy}
                    iconLabel="Laporan kendala"
                    chip="Beres"
                    title="Tidak ada laporan yang terbuka"
                    meta={[]}
                    footer="Lihat riwayat laporan"
                  />
                ) : (
                  tickets.map((ticket, i) => (
                    <PlanCard
                      key={ticket.id}
                      href="/admin/laporan-kendala"
                      tone={TICKET_TONES[i]}
                      icon={LifeBuoy}
                      iconLabel="Laporan kendala"
                      chip={ticket.priority === "HIGH" ? "Prioritas" : TICKET_STATUS[ticket.status].label}
                      urgent={ticket.priority === "HIGH"}
                      title={ticket.title}
                      meta={[
                        { icon: UserRound, text: ticket.reporter.name },
                        { icon: Clock3, text: `Dilaporkan ${timeAgo(ticket.createdAt, now, true)}` },
                      ]}
                      footer={ticket.status === "OPEN" ? "Belum ditangani" : "Sedang diproses"}
                    />
                  ))
                )}
                {tickets.length < 2 && (
                  <PlanCard
                    href="/admin/pengguna"
                    tone="periwinkle"
                    icon={LogIn}
                    iconLabel="Akun"
                    chip={`${data.neverLoggedIn} akun`}
                    title={data.neverLoggedIn ? "Akun belum pernah dipakai" : "Semua akun sudah dipakai"}
                    meta={[
                      {
                        icon: UserRound,
                        text: data.neverLoggedIn ? "Ingatkan pemiliknya atau nonaktifkan bila tidak dipakai" : "Setiap akun sudah pernah login",
                      },
                    ]}
                    footer="Buka pengguna"
                  />
                )}
              </PlanGrid>
            </section>

            <Card>
              <SectionTitle title="Akun perlu ditangani" href="/admin/pengguna" linkLabel="Buka pengguna" />
              {data.attention.length === 0 ? (
                <p className="text-sm text-ink-muted">Tidak ada akun yang perlu ditangani.</p>
              ) : (
                <ul className="divide-y divide-line">
                  {data.attention.map((item) => (
                    <li key={item.key} className="flex flex-col gap-1.5 py-3 sm:flex-row sm:items-center sm:justify-between">
                      <div className="min-w-0">
                        <p className="wrap-break-word text-sm font-semibold">{item.name}</p>
                        {item.detail && <p className="text-xs text-ink-muted">{item.detail}</p>}
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {item.reasons.map((reason) => (
                          <Badge key={reason.label} tone={reason.tone}>
                            {reason.label}
                          </Badge>
                        ))}
                      </div>
                    </li>
                  ))}
                </ul>
              )}

              <h3 className="mt-6 mb-3 font-display text-sm font-extrabold">Data induk</h3>
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
                {MASTER_TILES.map((tile) => (
                  <div key={tile.key} className="rounded-xl bg-canvas p-3.5">
                    <p className="flex items-center gap-1.5 text-xs font-semibold text-ink-muted">
                      <span className={cn("size-2 rounded-full", tile.dot)} aria-hidden />
                      {tile.label}
                    </p>
                    <p className="mt-1 font-display text-2xl font-extrabold">{formatNumber(data.master[tile.key])}</p>
                  </div>
                ))}
              </div>
            </Card>
          </>
        }
        side={
          <>
            <Card>
              <SectionTitle title="Kesehatan sistem" />
              <ul className="space-y-2">
                <li className="flex items-center gap-3 rounded-xl bg-canvas p-3">
                  <span className="grid size-10 shrink-0 place-items-center rounded-2xl bg-primary-100 text-primary-700">
                    <Database className="size-5" aria-hidden />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm font-semibold">Database</span>
                    <span className="block text-xs text-ink-muted">Neon PostgreSQL · respons {data.dbLatency} ms</span>
                  </span>
                  {dbHealthy ? (
                    <Badge tone="lime">
                      <CircleCheck aria-hidden />
                      Normal
                    </Badge>
                  ) : (
                    <Badge tone="peach">
                      <CircleAlert aria-hidden />
                      Lambat
                    </Badge>
                  )}
                </li>
                <li className="flex items-center gap-3 rounded-xl bg-canvas p-3">
                  <span className="grid size-10 shrink-0 place-items-center rounded-2xl bg-secondary-200 text-secondary-800">
                    <HardDrive className="size-5" aria-hidden />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm font-semibold">Penyimpanan file</span>
                    <span className="block text-xs text-ink-muted">
                      {formatBytes(data.storage.bytes)} terpakai ({formatNumber(data.storage.files)} file) · maks {data.storage.maxSizeMb} MB per file
                    </span>
                  </span>
                </li>
                <li className="flex items-center gap-3 rounded-xl bg-canvas p-3">
                  <span className="grid size-10 shrink-0 place-items-center rounded-2xl bg-peach-200 text-tertiary-900">
                    <DatabaseBackup className="size-5" aria-hidden />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm font-semibold">Backup</span>
                    <span className="block text-xs text-ink-muted">Dicadangkan otomatis oleh Neon, bisa dipulihkan ke titik waktu tertentu.</span>
                  </span>
                </li>
              </ul>
            </Card>

            <ChartCard
              className="min-w-0"
              title="Pengguna aktif per role"
              description="Satu akun bisa punya lebih dari satu role."
              chart={
                <BarList
                  max={maxRole}
                  ariaLabel="Pengguna aktif per role"
                  bars={data.roles.map((r) => ({ label: ROLE_META[r.role].label, value: r.count, display: formatNumber(r.count) }))}
                />
              }
              table={<DataTable columns={["Role", "Pengguna aktif"]} rows={data.roles.map((r) => [ROLE_META[r.role].label, r.count])} />}
            />
          </>
        }
      />

      <ChartCard
        className="min-w-0"
        title="Login berhasil per hari"
        description="14 hari terakhir, waktu WIB."
        chart={
          <ColumnChart
            points={data.logins.map((d) => ({
              label: formatShortDay(d.day),
              value: d.success,
              detail: `${formatShortDay(d.day)} · ${d.failed} gagal`,
            }))}
            unit="login"
            ariaLabel="Jumlah login berhasil per hari"
          />
        }
        table={<DataTable columns={["Tanggal", "Berhasil", "Gagal"]} rows={data.logins.map((d) => [formatShortDay(d.day), d.success, d.failed])} />}
      />

      <Card>
        <SectionTitle title="Audit log terbaru" href="/admin/audit-log" linkLabel="Semua log" />
        <ol className="relative grid gap-4 before:absolute before:top-2 before:bottom-2 before:left-[7px] before:w-px before:bg-line md:grid-cols-2 md:before:hidden">
          {data.auditLogs.map((log) => (
            <li key={log.id} className="relative pl-7">
              <span className="absolute top-1.5 left-0 size-[15px] rounded-full border-[3px] border-white bg-primary-400 shadow-card" aria-hidden />
              <p className="text-sm">{log.summary}</p>
              <p className="mt-0.5 text-xs text-ink-muted">
                {log.actor?.name ?? "Sistem"} · {timeAgo(log.createdAt, now)} · <span className="font-mono">{log.action}</span>
              </p>
            </li>
          ))}
        </ol>
      </Card>

      <TipCard text={ROLE_TIPS.ADMIN} className="lg:hidden" />
    </div>
  );
}
