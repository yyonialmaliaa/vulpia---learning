import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { Badge } from "@/components/ui/badge";
import { semesterLabel } from "@/lib/data/period";
import { subjectStyle } from "@/lib/subjects";
import { CARD_TONES } from "@/lib/tones";
import { cn } from "@/lib/utils";

type HeaderCourse = {
  subject: { code: string; name: string };
  classGroup: { name: string; _count: { enrollments: number } };
  teacher: { user: { name: string } };
  semester: { type: "GANJIL" | "GENAP"; status: string; academicYear: { name: string } };
};

export function CourseHeader({ course, backHref, aside }: { course: HeaderCourse; backHref: string; aside?: ReactNode }) {
  const { icon: Icon, tone } = subjectStyle(course.subject.code);
  return (
    <>
      <Link href={backHref} className="mb-3 inline-flex items-center gap-1 text-sm font-semibold text-primary-600 hover:text-primary-700">
        <ArrowLeft className="size-4" aria-hidden />
        Kelas Saya
      </Link>
      <div className="mb-5 flex flex-col gap-4 sm:flex-row sm:items-center">
        <div className="flex min-w-0 flex-1 items-center gap-4">
          <span className={cn("grid size-14 shrink-0 place-items-center rounded-2xl", CARD_TONES[tone].tile)}>
            <Icon className="size-6" aria-hidden />
          </span>
          <div className="min-w-0">
            <h1 className="font-display text-2xl leading-tight font-extrabold tracking-tight sm:text-3xl">{course.subject.name}</h1>
            <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
              <Badge tone="violet">{course.classGroup.name}</Badge>
              <Badge tone="outline">{course.teacher.user.name}</Badge>
              <Badge tone="slate">{course.classGroup._count.enrollments} siswa</Badge>
              <Badge tone="slate">{semesterLabel(course.semester)}</Badge>
            </div>
          </div>
        </div>
        {aside}
      </div>
    </>
  );
}

export function CourseTabs({ tabs }: { tabs: { key: string; label: string; href: string; active: boolean; count?: number }[] }) {
  return (
    <nav aria-label="Bagian kelas" className="mb-6 flex flex-wrap gap-1.5">
      {tabs.map((tab) => (
        <Link
          key={tab.key}
          href={tab.href}
          aria-current={tab.active ? "page" : undefined}
          className={cn(
            "inline-flex max-w-full flex-wrap items-center gap-x-2 gap-y-1 rounded-lg px-3.5 py-2 text-sm font-medium transition",
            tab.active ? "bg-ink text-white" : "bg-white text-ink-soft shadow-card hover:bg-primary-50 hover:text-primary-700",
          )}
        >
          {tab.label}
          {tab.count !== undefined && (
            <span className={cn("rounded-md px-1.5 py-0.5 text-xs tabular-nums", tab.active ? "bg-white/15" : "bg-canvas")}>{tab.count}</span>
          )}
        </Link>
      ))}
    </nav>
  );
}
