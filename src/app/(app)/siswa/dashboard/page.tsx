import { ArrowRight, Award, BookCheck, BookOpen, ClipboardList, Clock3, Flame, PenLine, School } from "lucide-react";
import type { Metadata } from "next";
import { AnnouncementList } from "@/components/dashboard/announcement-list";
import { CourseListItem } from "@/components/dashboard/course-list-item";
import { DashboardColumns, HeroRow } from "@/components/dashboard/dashboard-layout";
import { GreetingRow } from "@/components/dashboard/greeting-row";
import { PlanCard, PlanGrid } from "@/components/dashboard/plan-card";
import { ResumeCard } from "@/components/dashboard/resume-card";
import { currentClock } from "@/components/dashboard/schedule-list";
import { SpotlightCard } from "@/components/dashboard/spotlight-card";
import { TipCard } from "@/components/dashboard/tip-card";
import { WeekSchedule } from "@/components/dashboard/week-schedule";
import { Badge } from "@/components/ui/badge";
import { ButtonLink } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { Meter } from "@/components/ui/meter";
import { SectionTitle } from "@/components/ui/section-title";
import { StatTile } from "@/components/ui/stat-tile";
import { requireStudent } from "@/lib/auth/dal";
import { getStudentDashboard, type DeadlineItem } from "@/lib/data/student-dashboard";
import { DAY_NAMES, daysBetween, formatDayTime, greeting, timeAgo, wibDate } from "@/lib/datetime";
import { SUBJECT_GROUP } from "@/lib/labels";
import { ROLE_TIPS } from "@/lib/navigation";
import { cn, firstName, formatDecimal, formatPercent, percent } from "@/lib/utils";

export const metadata: Metadata = { title: "Dashboard" };

function describeDeadline(item: DeadlineItem, now: Date) {
  const diff = daysBetween(wibDate(now), wibDate(item.at));
  if (item.kind === "kuis") {
    if (!item.opensLater) return { chip: "Dibuka", urgent: true, when: `Tutup ${formatDayTime(item.at)}` };
    const chip = diff === 0 ? "Hari ini" : diff === 1 ? "Besok" : DAY_NAMES[wibDate(item.at).getUTCDay()];
    return { chip, urgent: false, when: `${formatDayTime(item.at)} · ${item.durationMinutes} menit` };
  }
  const when = `Tenggat ${formatDayTime(item.at)}`;
  if (item.overdue) return { chip: "Terlambat", urgent: true, when };
  if (item.revision) return { chip: "Revisi", urgent: true, when };
  if (diff <= 0) return { chip: "Hari ini", urgent: true, when };
  if (diff === 1) return { chip: "Besok", urgent: true, when };
  return { chip: `${diff} hari lagi`, urgent: false, when };
}

export default async function StudentDashboardPage() {
  const user = await requireStudent();
  const data = await getStudentDashboard(user.studentId);
  const now = new Date();
  const hello = `Halo, ${firstName(user.name)}!`;

  if (data.status !== "ok") {
    return (
      <div className="space-y-6">
        <GreetingRow name={user.name} title={hello} subtitle="Selamat datang di Vulpia Learning." />
        <Card>
          <EmptyState
            title={data.status === "no-class" ? "Kamu belum masuk rombel" : "Belum ada semester aktif"}
            description={
              data.status === "no-class"
                ? "Kelas dan jadwalmu akan muncul setelah admin menempatkanmu di rombel. Hubungi wali kelas atau admin sekolah."
                : "Dashboard akan terisi setelah admin mengaktifkan semester."
            }
          />
        </Card>
      </div>
    );
  }

  const materialPct = percent(data.materials.completed, data.materials.total);
  const activity = data.activity;
  const activityNotes = [activity.late && `${activity.late} terlambat`, activity.missed && `${activity.missed} terlewat`].filter(Boolean);
  const tasks = data.deadlines.filter((d) => d.kind === "tugas");
  const overdueCount = tasks.filter((d) => d.overdue).length;
  const urgentCount = tasks.filter((d) => !d.overdue && describeDeadline(d, now).urgent).length;
  const plans = data.deadlines.slice(0, 2);
  const resume = data.continueLearning;
  const recentCourses = data.courses
    .filter((course) => course.id !== resume?.courseId)
    .sort((a, b) => (b.lastOpenedAt?.getTime() ?? 0) - (a.lastOpenedAt?.getTime() ?? 0))
    .slice(0, resume ? 3 : 4);

  // Di HP jadwal tampil tepat setelah ringkasan, di desktop pindah ke kolom samping
  const weekSchedule = (
    <WeekSchedule
      title="Jadwal minggu ini"
      days={data.week.days}
      initial={data.week.initial}
      monthLabel={data.week.monthLabel}
      live={currentClock(now)}
      href="/siswa/jadwal"
    />
  );

  return (
    <div className="space-y-6">
      <GreetingRow
        name={user.name}
        title={hello}
        subtitle="Hari ini semangat belajar, ya?"
        aside={
          <Badge tone="violet" className="px-3 py-1.5 text-sm">
            <School aria-hidden />
            {data.classGroup.name}
          </Badge>
        }
      />

      <HeroRow
        spotlight={
          <SpotlightCard
            chip={greeting(now)}
            pose={data.pendingAssignments + overdueCount > 0 ? "backpack" : "cheer"}
            title={data.pendingAssignments + overdueCount > 0 ? "Siap selesaikan tugasmu?" : "Semua tugas sudah beres!"}
            description={
              overdueCount > 0
                ? `${overdueCount} tugas sudah lewat tenggat. Kumpulkan secepatnya, lalu lanjut ke tugas berikutnya.`
                : data.pendingAssignments > 0
                  ? `Ada ${data.pendingAssignments} tugas yang menunggu${urgentCount ? `, ${urgentCount} di antaranya perlu segera` : ""}. Kerjakan lebih awal supaya tidak menumpuk.`
                  : "Tidak ada tugas yang menunggu. Waktu yang pas untuk mengulang materi."
            }
          >
            <ButtonLink href="/siswa/tugas" variant="inverted">
              Ayo kerjakan
              <ArrowRight aria-hidden />
            </ButtonLink>
          </SpotlightCard>
        }
        stats={
          <>
            <StatTile
              label="Tugas mendatang"
              value={data.pendingAssignments}
              icon={ClipboardList}
              tone="peach"
              hint={overdueCount ? `${overdueCount} lewat tenggat` : urgentCount ? `${urgentCount} perlu segera dikerjakan` : "Tidak ada yang mepet"}
            />
            <StatTile
              label="Materi selesai"
              value={formatPercent(Math.round(materialPct))}
              icon={BookCheck}
              tone="violet"
              hint={`${data.materials.completed} dari ${data.materials.total} materi`}
            >
              <Meter value={materialPct} label="Materi selesai" />
            </StatTile>
            <StatTile
              label="Keaktifan"
              value={activity.rate !== null ? formatPercent(Math.round(activity.rate)) : "-"}
              icon={Flame}
              tone="lime"
              hint={
                activity.due === 0
                  ? "Belum ada tenggat yang lewat"
                  : activityNotes.length
                    ? `${activity.onTime} dari ${activity.due} tepat waktu, ${activityNotes.join(", ")}`
                    : `Semua ${activity.due} tugas dan kuis tepat waktu`
              }
            />
            <StatTile
              label="Rata-rata nilai"
              value={data.average !== null ? formatDecimal(Math.round(data.average * 10) / 10) : "-"}
              suffix={data.average !== null ? "/100" : undefined}
              icon={Award}
              tone="periwinkle"
              hint={`Dari ${data.gradedCount} tugas dan kuis`}
            />
          </>
        }
      />

      <DashboardColumns
        main={
          <>
            <div className="xl:hidden">{weekSchedule}</div>

            <section aria-labelledby="rencana-belajar">
              <SectionTitle id="rencana-belajar" title="Rencana belajar" description="Tugas dan kuis terdekat" href="/siswa/tugas" />
              {plans.length === 0 ? (
                <Card>
                  <EmptyState pose="cheer" title="Tidak ada tenggat" description="Belum ada tugas atau kuis baru. Waktunya baca materi!" />
                </Card>
              ) : (
                <PlanGrid count={plans.length}>
                  {plans.map((item) => {
                    const info = describeDeadline(item, now);
                    const isTask = item.kind === "tugas";
                    return (
                      <PlanCard
                        key={`${item.kind}-${item.id}`}
                        href={isTask ? `/siswa/tugas/${item.id}` : `/siswa/ujian/${item.id}`}
                        tone={isTask ? "peach" : "periwinkle"}
                        icon={isTask ? ClipboardList : PenLine}
                        iconLabel={isTask ? "Tugas" : "Kuis"}
                        chip={info.chip}
                        urgent={info.urgent}
                        title={item.title}
                        meta={[
                          { icon: Clock3, text: info.when },
                          { icon: BookOpen, text: item.subject },
                        ]}
                        footer={item.teacher}
                      />
                    );
                  })}
                </PlanGrid>
              )}
            </section>

            <section aria-labelledby="lanjutkan-belajar">
              <SectionTitle
                id="lanjutkan-belajar"
                title="Lanjutkan belajar"
                description="Kelas yang terakhir kamu buka"
                href="/siswa/kelas"
                linkLabel="Semua kelas"
              />
              <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-1">
                {resume && (
                  <ResumeCard
                    href={`/siswa/materi/${resume.materialId}`}
                    code={resume.code}
                    eyebrow={`Terakhir dibuka ${timeAgo(resume.lastOpenedAt, now, true)}`}
                    title={resume.title}
                    subtitle={resume.section ? `${resume.subject} · ${resume.section}` : resume.subject}
                  />
                )}
                {recentCourses.map((course) => {
                  const progress = percent(course.completed, course.materials);
                  return (
                    <CourseListItem
                      key={course.id}
                      href={`/siswa/kelas/${course.id}`}
                      code={course.code}
                      eyebrow={SUBJECT_GROUP[course.group]}
                      title={course.subject}
                      progress={progress}
                      progressLabel={`${Math.round(progress)}%`}
                    />
                  );
                })}
              </div>
            </section>
          </>
        }
        side={
          <>
            <div className="hidden xl:block">{weekSchedule}</div>

            <Card>
              <SectionTitle title="Nilai terbaru" href="/siswa/nilai" />
              {data.recentGrades.length === 0 ? (
                <p className="text-sm text-ink-muted">Belum ada nilai yang terbit.</p>
              ) : (
                <ul className="space-y-2">
                  {data.recentGrades.map((grade) => (
                    <li key={grade.id} className="flex items-center gap-3 rounded-xl bg-canvas px-3 py-2.5">
                      <span
                        className={cn(
                          "grid size-10 shrink-0 place-items-center rounded-2xl",
                          grade.kind === "Tugas" ? "bg-peach-200 text-tertiary-900" : "bg-periwinkle-100 text-periwinkle-600",
                        )}
                      >
                        {grade.kind === "Tugas" ? <ClipboardList className="size-[18px]" aria-hidden /> : <PenLine className="size-[18px]" aria-hidden />}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block wrap-break-word text-sm font-semibold">{grade.title}</span>
                        <span className="block wrap-break-word text-xs text-ink-muted">
                          {grade.kind} · {grade.subject}
                        </span>
                      </span>
                      <span
                        className={cn(
                          "shrink-0 rounded-full px-2.5 py-1 font-display text-sm font-extrabold tabular-nums",
                          grade.score >= grade.passing ? "bg-secondary-300 text-secondary-950" : "bg-peach-200 text-tertiary-900",
                        )}
                        title={grade.score >= grade.passing ? "Tuntas" : `Di bawah KKTP ${grade.passing}`}
                      >
                        {formatDecimal(grade.score)}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </Card>
          </>
        }
      />

      <Card>
        <SectionTitle title="Pengumuman" href="/siswa/pengumuman" linkLabel="Semua" />
        {data.announcements.length === 0 ? (
          <p className="text-sm text-ink-muted">Belum ada pengumuman.</p>
        ) : (
          <AnnouncementList items={data.announcements} href="/siswa/pengumuman" layout="grid" />
        )}
      </Card>

      <TipCard text={ROLE_TIPS.SISWA} className="lg:hidden" />
    </div>
  );
}
