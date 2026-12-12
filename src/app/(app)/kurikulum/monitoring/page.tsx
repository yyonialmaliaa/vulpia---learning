import { Activity, ClipboardCheck, FileClock, School } from "lucide-react";
import type { Metadata } from "next";
import { FileList } from "@/components/courses/file-list";
import { CourseMonitorList } from "@/components/monitoring/course-monitor-list";
import { EvaluationNoteForm, ReviewModuleForm } from "@/components/monitoring/monitoring-forms";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Card, CardHeader } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { FilterChips } from "@/components/ui/filter-chips";
import { PageHeader } from "@/components/ui/page-header";
import { StatTile } from "@/components/ui/stat-tile";
import type { ReviewStatus } from "@/generated/prisma/enums";
import { requireRole } from "@/lib/auth/dal";
import { ROLE_META } from "@/lib/auth/roles";
import { getCourseMonitoring } from "@/lib/data/monitoring";
import { getActiveSemester } from "@/lib/data/period";
import { formatDateTime, timeAgo } from "@/lib/datetime";
import { REVIEW_STATUS } from "@/lib/labels";
import { prisma } from "@/lib/prisma";
import { formatPercent } from "@/lib/utils";

export const metadata: Metadata = { title: "Monitoring Pembelajaran" };

const TABS = { kelas: "Kelas", modul: "Modul ajar", catatan: "Catatan evaluasi" } as const;
type Tab = keyof typeof TABS;
const MODULE_FILTERS: Record<string, ReviewStatus> = { menunggu: "SUBMITTED", revisi: "NEEDS_REVISION", disetujui: "APPROVED" };

export default async function CurriculumMonitoringPage({ searchParams }: PageProps<"/kurikulum/monitoring">) {
  const user = await requireRole("KURIKULUM");
  const query = await searchParams;
  const tab: Tab = query.tab === "modul" || query.tab === "catatan" ? query.tab : "kelas";
  const semester = await getActiveSemester();
  const header = (
    <PageHeader title="Monitoring Pembelajaran" description="Kelengkapan materi dan modul ajar, keaktifan siswa, nilai, dan antrean penilaian per kelas." />
  );
  if (!semester) {
    return (
      <>
        {header}
        <Card>
          <EmptyState title="Belum ada semester aktif" />
        </Card>
      </>
    );
  }

  const [monitor, groups, pendingModules] = await Promise.all([
    getCourseMonitoring(semester.id),
    prisma.classGroup.findMany({
      where: { academicYearId: semester.academicYearId },
      orderBy: [{ gradeLevel: "asc" }, { name: "asc" }],
      select: { id: true, name: true },
    }),
    prisma.teachingModule.count({ where: { status: "SUBMITTED", course: { semesterId: semester.id }, teacher: { userId: { not: user.id } } } }),
  ]);
  const withActivity = monitor.rows.filter((r) => r.activity !== null);
  const avgActivity = withActivity.length ? withActivity.reduce((s, r) => s + r.activity!, 0) / withActivity.length : null;
  const base = "/kurikulum/monitoring";

  return (
    <>
      {header}
      <div className="mb-6 grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        <StatTile
          label="Kelas dipantau"
          value={monitor.rows.length}
          icon={School}
          tone="violet"
          hint={`${monitor.rows.filter((r) => r.materials === 0).length} belum punya materi`}
        />
        <StatTile label="Modul menunggu" value={pendingModules} icon={FileClock} tone="peach" hint="Perlu direview" />
        <StatTile
          label="Keaktifan"
          value={avgActivity === null ? "-" : formatPercent(Math.round(avgActivity))}
          icon={Activity}
          tone="lime"
          hint="Rata-rata per kelas"
        />
        <StatTile
          label="Ketepatan menilai"
          value={monitor.gradingRate === null ? "-" : formatPercent(Math.round(monitor.gradingRate))}
          icon={ClipboardCheck}
          tone="periwinkle"
          hint="Dinilai sepekan setelah tenggat"
        />
      </div>
      <div className="mb-6">
        <FilterChips
          label="Bagian monitoring"
          surface="white"
          chips={(Object.keys(TABS) as Tab[]).map((k) => ({
            key: k,
            label: TABS[k],
            href: `${base}?tab=${k}`,
            active: k === tab,
            count: k === "modul" ? pendingModules : undefined,
          }))}
        />
      </div>

      {tab === "kelas" && <ClassesTab rows={monitor.rows} groups={groups} rombel={typeof query.rombel === "string" ? query.rombel : undefined} />}
      {tab === "modul" && (
        <ModulesTab semesterId={semester.id} userId={user.id} filter={typeof query.status === "string" ? query.status : "menunggu"} reviewed={query.ditinjau} />
      )}
      {tab === "catatan" && (
        <NotesTab
          semesterId={semester.id}
          userId={user.id}
          defaults={{ teacherId: typeof query.guru === "string" ? query.guru : "", courseId: typeof query.kelas === "string" ? query.kelas : "" }}
        />
      )}
    </>
  );
}

function ClassesTab({
  rows,
  groups,
  rombel,
}: {
  rows: Awaited<ReturnType<typeof getCourseMonitoring>>["rows"];
  groups: { id: string; name: string }[];
  rombel?: string;
}) {
  const selected = groups.find((g) => g.id === rombel);
  const list = selected ? rows.filter((r) => r.classGroup.id === selected.id) : rows;
  return (
    <>
      <div className="mb-4">
        <FilterChips
          label="Saring rombel"
          chips={[
            { key: "", label: "Semua rombel", href: "/kurikulum/monitoring", active: !selected },
            ...groups.map((g) => ({ key: g.id, label: g.name, href: `/kurikulum/monitoring?rombel=${g.id}`, active: g.id === selected?.id })),
          ]}
        />
      </div>
      <p className="mb-3 text-sm text-ink-muted">
        Angka merah perlu perhatian: belum ada materi, keaktifan di bawah 75%, rata-rata di bawah KKTP, atau pekerjaan yang lewat sepekan belum dinilai.
      </p>
      {list.length === 0 ? (
        <Card>
          <EmptyState title="Belum ada kelas" />
        </Card>
      ) : (
        <CourseMonitorList rows={list} noteHref={(row) => `/kurikulum/monitoring?tab=catatan&guru=${row.teacherId}&kelas=${row.id}#form-catatan`} />
      )}
    </>
  );
}

async function ModulesTab({
  semesterId,
  userId,
  filter,
  reviewed,
}: {
  semesterId: string;
  userId: string;
  filter: string;
  reviewed: string | string[] | undefined;
}) {
  const status = MODULE_FILTERS[filter] ?? "SUBMITTED";
  const modules = await prisma.teachingModule.findMany({
    where: { status, course: { semesterId } },
    orderBy: { updatedAt: status === "SUBMITTED" ? "asc" : "desc" },
    take: 50,
    select: {
      id: true,
      title: true,
      description: true,
      updatedAt: true,
      reviewNote: true,
      teacher: { select: { userId: true, user: { select: { name: true } } } },
      course: { select: { subject: { select: { name: true } }, classGroup: { select: { name: true } } } },
      reviewedBy: { select: { name: true } },
      files: { select: { id: true, originalName: true, size: true, mimeType: true } },
    },
  });
  const returnTo = `/kurikulum/monitoring?tab=modul&status=${filter}`;
  return (
    <>
      {reviewed === "setuju" && (
        <Alert kind="success" className="mb-4">
          Modul disetujui dan guru sudah diberi tahu.
        </Alert>
      )}
      {reviewed === "revisi" && (
        <Alert kind="success" className="mb-4">
          Permintaan revisi terkirim ke guru.
        </Alert>
      )}
      <div className="mb-4">
        <FilterChips
          label="Status modul"
          chips={Object.entries(MODULE_FILTERS).map(([key, value]) => ({
            key,
            label: REVIEW_STATUS[value].label,
            href: `/kurikulum/monitoring?tab=modul&status=${key}`,
            active: key === filter,
          }))}
        />
      </div>
      {modules.length === 0 ? (
        <Card>
          <EmptyState
            pose={status === "SUBMITTED" ? "cheer" : "sleep"}
            title={status === "SUBMITTED" ? "Tidak ada modul yang menunggu review" : "Belum ada modul di sini"}
          />
        </Card>
      ) : (
        <ul className="space-y-3">
          {modules.map((m) => (
            <li key={m.id} className="rounded-2xl bg-white p-5 shadow-card sm:p-6">
              <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_22rem]">
                <div className="min-w-0">
                  <p className="font-display text-xs font-bold text-primary-600">
                    {m.course.subject.name} {m.course.classGroup.name}
                  </p>
                  <h2 className="mt-1 font-display text-base font-bold">{m.title}</h2>
                  <p className="text-xs text-ink-muted">
                    {m.teacher.user.name} · {timeAgo(m.updatedAt)}
                  </p>
                  {m.description && <p className="mt-3 text-sm leading-relaxed whitespace-pre-line text-ink-soft">{m.description}</p>}
                  {m.files.length > 0 ? (
                    <div className="mt-3">
                      <FileList files={m.files} />
                    </div>
                  ) : (
                    <p className="mt-3 text-sm text-ink-muted">Tidak ada file terlampir.</p>
                  )}
                  {m.reviewNote && status !== "SUBMITTED" && (
                    <p className="mt-3 rounded-2xl bg-canvas p-3 text-sm text-ink-soft">
                      {m.reviewNote}
                      {m.reviewedBy && <span className="block text-xs text-ink-muted">{m.reviewedBy.name}</span>}
                    </p>
                  )}
                </div>
                {status === "SUBMITTED" &&
                  (m.teacher.userId === userId ? (
                    <p className="rounded-2xl bg-canvas p-4 text-sm text-ink-muted">Ini modul milikmu sendiri, jadi direview kepala sekolah.</p>
                  ) : (
                    <div className="rounded-2xl bg-canvas p-4">
                      <ReviewModuleForm moduleId={m.id} as="KURIKULUM" returnTo={returnTo} />
                    </div>
                  ))}
              </div>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}

async function NotesTab({ semesterId, userId, defaults }: { semesterId: string; userId: string; defaults: { teacherId: string; courseId: string } }) {
  const [courses, notes] = await Promise.all([
    prisma.course.findMany({
      where: { semesterId, isArchived: false, teacher: { userId: { not: userId } } },
      orderBy: [{ classGroup: { name: "asc" } }, { subject: { name: "asc" } }],
      select: {
        id: true,
        teacherId: true,
        subject: { select: { name: true } },
        classGroup: { select: { name: true } },
        teacher: { select: { user: { select: { name: true } } } },
      },
    }),
    prisma.evaluationNote.findMany({
      orderBy: { createdAt: "desc" },
      take: 40,
      select: {
        id: true,
        category: true,
        content: true,
        createdAt: true,
        acknowledgedAt: true,
        authorRole: true,
        author: { select: { name: true } },
        teacher: { select: { user: { select: { name: true } } } },
        course: { select: { subject: { select: { name: true } }, classGroup: { select: { name: true } } } },
      },
    }),
  ]);
  const teachers = [...new Map(courses.map((c) => [c.teacherId, { id: c.teacherId, name: c.teacher.user.name }])).values()].sort((a, b) =>
    a.name.localeCompare(b.name),
  );
  return (
    <div className="grid gap-6 xl:grid-cols-12">
      <div className="min-w-0 xl:col-span-7">
        {notes.length === 0 ? (
          <Card>
            <EmptyState title="Belum ada catatan evaluasi" />
          </Card>
        ) : (
          <ul className="space-y-3">
            {notes.map((note) => (
              <li key={note.id} className="rounded-2xl bg-white p-5 shadow-card">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="font-display text-sm font-bold">{note.teacher.user.name}</span>
                  {note.category && <Badge tone="slate">{note.category}</Badge>}
                  {note.acknowledgedAt ? <Badge tone="lime">Sudah dibaca</Badge> : <Badge tone="amber">Belum dibaca</Badge>}
                </div>
                {note.course && (
                  <p className="text-xs text-ink-muted">
                    {note.course.subject.name} {note.course.classGroup.name}
                  </p>
                )}
                <p className="mt-2 text-sm leading-relaxed whitespace-pre-line">{note.content}</p>
                <p className="mt-2 text-xs text-ink-muted">
                  {note.author.name} ({ROLE_META[note.authorRole].label}) · {formatDateTime(note.createdAt)}
                </p>
              </li>
            ))}
          </ul>
        )}
      </div>
      <Card id="form-catatan" className="min-w-0 scroll-mt-28 xl:col-span-5 xl:self-start">
        <CardHeader title="Tulis catatan untuk guru" description="Guru mendapat notifikasi dan bisa menandai catatan sudah dibaca." />
        <EvaluationNoteForm
          as="KURIKULUM"
          teachers={teachers}
          courses={courses.map((c) => ({ id: c.id, teacherId: c.teacherId, label: `${c.subject.name} · ${c.classGroup.name}` }))}
          defaults={defaults}
        />
      </Card>
    </div>
  );
}
