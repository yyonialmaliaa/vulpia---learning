import {
  ArrowRight,
  Award,
  BookOpen,
  CalendarClock,
  ClipboardCheck,
  Clock3,
  FileUp,
  Flame,
  MapPin,
  UsersRound,
} from "lucide-react";
import type { Metadata } from "next";
import { CourseTile } from "@/components/dashboard/course-tile";
import { DashboardColumns, HeroRow } from "@/components/dashboard/dashboard-layout";
import { DueBadge } from "@/components/dashboard/due-badge";
import { GreetingRow } from "@/components/dashboard/greeting-row";
import { PlanCard, PlanGrid } from "@/components/dashboard/plan-card";
import { currentClock } from "@/components/dashboard/schedule-list";
import { SpotlightCard } from "@/components/dashboard/spotlight-card";
import { TipCard } from "@/components/dashboard/tip-card";
import { WeekSchedule } from "@/components/dashboard/week-schedule";
import { AcknowledgeNote } from "@/components/monitoring/monitoring-forms";
import { Badge } from "@/components/ui/badge";
import { ButtonLink } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { Meter } from "@/components/ui/meter";
import { SectionTitle } from "@/components/ui/section-title";
import { StatTile } from "@/components/ui/stat-tile";
import { requireTeacher } from "@/lib/auth/dal";
import { ROLE_META } from "@/lib/auth/roles";
import { ACTIVITY_ALERT } from "@/lib/data/activity";
import { getTeacherDashboard } from "@/lib/data/teacher-dashboard";
import { formatDayTime, greeting, timeAgo } from "@/lib/datetime";
import { ROLE_TIPS } from "@/lib/navigation";
import { firstName, formatDecimal, formatPercent } from "@/lib/utils";

export const metadata: Metadata = { title: "Dashboard Guru" };

const clock = (time: string) => time.replace(":", ".");

export default async function TeacherDashboardPage() {
  const user = await requireTeacher();
  const data = await getTeacherDashboard(user.teacherId);
  const now = new Date();
  const hello = `Halo, ${firstName(user.name)}!`;

  if (data.status !== "ok") {
    return (
      <div className="space-y-6">
        <GreetingRow name={user.name} title={hello} subtitle="Selamat datang di Vulpia Learning." />
        <Card>
          <EmptyState title="Belum ada semester aktif" description="Dashboard akan terisi setelah admin mengaktifkan semester." />
        </Card>
      </div>
    );
  }

  const next = data.nextClass;
  const toGrade = data.toGrade[0];

  // Di HP jadwal tampil tepat setelah ringkasan, di desktop pindah ke kolom samping
  const weekSchedule = (
    <WeekSchedule
      title="Jadwal mengajar minggu ini"
      days={data.week.days}
      initial={data.week.initial}
      monthLabel={data.week.monthLabel}
      live={currentClock(now)}
      href="/guru/jadwal"
      emptyText="Tidak ada jadwal mengajar di hari ini."
    />
  );

  return (
    <div className="space-y-6">
      <GreetingRow
        name={user.name}
        title={hello}
        subtitle="Siap mengajar hari ini?"
        aside={
          <Badge tone="violet" className="px-3 py-1.5 text-sm">
            <BookOpen aria-hidden />
            {data.courses.length} kelas diampu
          </Badge>
        }
      />

      <HeroRow
        spotlight={
          <SpotlightCard
            chip={greeting(now)}
            pose={data.pendingTotal > 0 ? "teach" : "cheer"}
            title={data.pendingTotal > 0 ? "Siap menilai pekerjaan siswa?" : "Semua pekerjaan sudah dinilai"}
            description={
              data.pendingTotal > 0
                ? `Ada ${data.pendingTotal} pekerjaan dari ${data.toGrade.length} tugas yang menunggu nilai dan komentarmu.`
                : "Terima kasih! Kamu bisa menyiapkan materi untuk pertemuan berikutnya."
            }
          >
            <ButtonLink href="/guru/tugas" variant="inverted">
              {data.pendingTotal > 0 ? "Mulai menilai" : "Lihat tugas"}
              <ArrowRight aria-hidden />
            </ButtonLink>
            <ButtonLink href="/guru/materi" variant="white">
              <FileUp aria-hidden />
              Unggah materi
            </ButtonLink>
          </SpotlightCard>
        }
        stats={
          <>
            <StatTile
              label="Kelas diampu"
              value={data.courses.length}
              icon={BookOpen}
              tone="violet"
              hint={`${data.classGroupCount} rombel, ${data.weeklyMeetings} pertemuan per pekan`}
            />
            <StatTile
              label="Perlu dinilai"
              value={data.pendingTotal}
              icon={ClipboardCheck}
              tone="peach"
              hint={data.toGrade.length ? `Dari ${data.toGrade.length} tugas` : "Tidak ada antrean"}
            />
            <StatTile
              label="Keaktifan siswa"
              value={data.activity.rate !== null ? formatPercent(Math.round(data.activity.rate)) : "-"}
              icon={Flame}
              tone="lime"
              hint={data.lowActivity.total ? `${data.lowActivity.total} siswa kurang aktif` : "Tugas dan kuis tepat waktu"}
            />
            <StatTile
              label="Rata-rata nilai"
              value={data.average !== null ? formatDecimal(Math.round(data.average * 10) / 10) : "-"}
              suffix={data.average !== null ? "/100" : undefined}
              icon={Award}
              tone="periwinkle"
              hint={data.mastery !== null ? `Ketuntasan ${formatPercent(Math.round(data.mastery))}` : "Belum ada nilai"}
            />
          </>
        }
      />

      <DashboardColumns
        main={
          <>
            <div className="xl:hidden">{weekSchedule}</div>

            <section aria-labelledby="rencana-mengajar">
              <SectionTitle id="rencana-mengajar" title="Rencana mengajar" description="Kelas berikutnya dan tugas yang perlu dinilai" />
              <PlanGrid count={2}>
                {next ? (
                  <PlanCard
                    href={next.entry.courseId ? `/guru/kelas/${next.entry.courseId}` : "/guru/jadwal"}
                    tone="periwinkle"
                    icon={CalendarClock}
                    iconLabel="Kelas berikutnya"
                    chip={next.live ? "Berlangsung" : next.day}
                    urgent={next.live}
                    title={next.entry.title}
                    meta={[
                      { icon: Clock3, text: `${clock(next.entry.startTime)} - ${clock(next.entry.endTime)}` },
                      { icon: MapPin, text: next.entry.room ?? "Ruang belum diatur" },
                    ]}
                    footer={next.entry.subtitle}
                  />
                ) : (
                  <PlanCard
                    href="/guru/jadwal"
                    tone="periwinkle"
                    icon={CalendarClock}
                    iconLabel="Kelas berikutnya"
                    chip="Pekan ini"
                    title="Belum ada jadwal mengajar"
                    meta={[]}
                    footer="Lihat jadwal"
                  />
                )}
                {toGrade ? (
                  <PlanCard
                    href={`/guru/tugas/${toGrade.id}`}
                    tone="peach"
                    icon={ClipboardCheck}
                    iconLabel="Perlu dinilai"
                    chip={`${toGrade.count} baru`}
                    title={toGrade.title}
                    meta={[
                      { icon: UsersRound, text: `${toGrade.subject} · ${toGrade.className}` },
                      { icon: Clock3, text: `Tenggat ${formatDayTime(toGrade.dueAt)}` },
                    ]}
                    footer={data.toGrade.length > 1 ? `+${data.toGrade.length - 1} tugas lain menunggu` : "Satu-satunya antrean"}
                  />
                ) : (
                  <PlanCard
                    href="/guru/tugas"
                    tone="peach"
                    icon={ClipboardCheck}
                    iconLabel="Perlu dinilai"
                    chip="Beres"
                    title="Semua pekerjaan sudah dinilai"
                    meta={[]}
                    footer="Lihat tugas"
                  />
                )}
              </PlanGrid>
            </section>

            <section aria-labelledby="kelas-diampu">
              <SectionTitle id="kelas-diampu" title="Kelas yang kamu ampu" description="Sesuai penugasan dari kurikulum" href="/guru/kelas" linkLabel="Kelola" />
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                {data.courses.map((course) => (
                  <CourseTile
                    key={course.id}
                    href={`/guru/kelas/${course.id}`}
                    code={course.code}
                    chip={course.className}
                    title={course.subject}
                    meta={[
                      `${course.students} siswa`,
                      `${course.materials} materi`,
                      ...(course.mastery !== null ? [`Tuntas ${formatPercent(Math.round(course.mastery))}`] : []),
                    ]}
                    footer={course.average !== null ? `Rata-rata ${formatDecimal(Math.round(course.average))}` : "Belum ada nilai"}
                  />
                ))}
              </div>
            </section>

            <Card>
              <SectionTitle title="Tugas terbaru" description="Siswa yang sudah mengumpulkan" href="/guru/tugas" linkLabel="Semua" />
              <ul className="space-y-4">
                {data.recentAssignments.map((assignment) => (
                  <li key={assignment.id}>
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="wrap-break-word text-sm font-semibold">{assignment.title}</p>
                        <p className="text-xs text-ink-muted">{assignment.className}</p>
                      </div>
                      {assignment.dueAt < now ? <Badge tone="slate">Tenggat lewat</Badge> : <DueBadge at={assignment.dueAt} now={now} />}
                    </div>
                    <Meter
                      value={assignment.submitted}
                      max={assignment.students || 1}
                      tone="lime"
                      label={`Pengumpulan ${assignment.title}`}
                      className="mt-2"
                    />
                    <p className="mt-1 text-xs text-ink-muted">
                      {assignment.submitted} dari {assignment.students} siswa sudah mengumpulkan
                    </p>
                  </li>
                ))}
              </ul>
            </Card>
          </>
        }
        side={
          <>
            <div className="hidden xl:block">{weekSchedule}</div>

            <Card>
              <SectionTitle
                title="Siswa kurang aktif"
                description={`Tugas dan kuis tepat waktu di bawah ${ACTIVITY_ALERT}%`}
                aside={<Flame className="size-6 shrink-0 text-tertiary-700" aria-hidden />}
              />
              {data.lowActivity.total === 0 ? (
                <p className="text-sm text-ink-muted">Semua siswa di kelasmu rajin mengerjakan tugas dan kuis.</p>
              ) : (
                <>
                  <ul className="space-y-2">
                    {data.lowActivity.students.map((student) => (
                      <li key={student.id} className="flex items-center gap-3 rounded-2xl bg-canvas px-3 py-2.5">
                        <span className="min-w-0 flex-1">
                          <span className="block wrap-break-word text-sm font-semibold">{student.name}</span>
                          <span className="block wrap-break-word text-xs text-ink-muted">
                            {student.className}
                            {student.missed > 0 && ` · ${student.missed} terlewat`}
                            {student.late > 0 && ` · ${student.late} terlambat`}
                          </span>
                        </span>
                        <Badge tone="peach">{formatPercent(Math.round(student.rate))}</Badge>
                      </li>
                    ))}
                  </ul>
                  {data.lowActivity.total > data.lowActivity.students.length && (
                    <p className="mt-3 text-xs text-ink-muted">
                      Dan {data.lowActivity.total - data.lowActivity.students.length} siswa lainnya.
                    </p>
                  )}
                </>
              )}
            </Card>

            <Card>
              <SectionTitle title="Catatan evaluasi" description="Dari kurikulum dan kepala sekolah" href="/guru/catatan" linkLabel="Semua" />
              {data.notes.length === 0 ? (
                <p className="text-sm text-ink-muted">Belum ada catatan.</p>
              ) : (
                <ul className="space-y-3">
                  {data.notes.map((note) => (
                    <li key={note.id} className="relative overflow-hidden rounded-xl bg-canvas p-3.5">
                      {!note.acknowledgedAt && <span className="absolute inset-y-0 left-0 w-1 bg-primary-500" aria-hidden />}
                      <div className="flex flex-wrap items-center gap-1.5">
                        {!note.acknowledgedAt && <Badge tone="red">Baru</Badge>}
                        {note.category && <Badge tone="slate">{note.category}</Badge>}
                      </div>
                      <p className="mt-2 text-sm">{note.content}</p>
                      <p className="mt-2 text-xs text-ink-muted">
                        {note.author.name} ({ROLE_META[note.authorRole].label}) · {timeAgo(note.createdAt, now)}
                      </p>
                      {!note.acknowledgedAt && (
                        <div className="mt-2.5">
                          <AcknowledgeNote noteId={note.id} />
                        </div>
                      )}
                    </li>
                  ))}
                </ul>
              )}
            </Card>
          </>
        }
      />

      <TipCard text={ROLE_TIPS.GURU} className="lg:hidden" />
    </div>
  );
}
