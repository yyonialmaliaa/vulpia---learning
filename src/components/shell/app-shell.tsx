import { Bell } from "lucide-react";
import Link from "next/link";
import { Suspense, type ReactNode } from "react";
import { LogoMark } from "@/components/brand/logo";
import { BottomNav } from "@/components/shell/bottom-nav";
import { NotificationBell } from "@/components/shell/notification-bell";
import { Sidebar } from "@/components/shell/sidebar";
import { TopbarTitle } from "@/components/shell/topbar-title";
import type { ShellUser } from "@/components/shell/types";
import { UserMenu } from "@/components/shell/user-menu";
import type { CurrentUser } from "@/lib/auth/dal";
import { roleBase, roleHome, type Role } from "@/lib/auth/roles";
import { getActiveSemester, semesterLabel } from "@/lib/data/period";
import { prisma } from "@/lib/prisma";
import { getSetting } from "@/lib/settings";

async function Notifications({ userId, role }: { userId: string; role: Role }) {
  const [items, unreadCount] = await Promise.all([
    prisma.notification.findMany({
      where: { userId },
      orderBy: { createdAt: "desc" },
      take: 8,
      select: { id: true, type: true, title: true, body: true, link: true, readAt: true, createdAt: true },
    }),
    prisma.notification.count({ where: { userId, readAt: null } }),
  ]);
  return (
    <NotificationBell
      unreadCount={unreadCount}
      allHref={`${roleBase(role)}/notifikasi`}
      items={items.map((n) => ({
        id: n.id,
        type: n.type,
        title: n.title,
        body: n.body,
        link: n.link,
        read: n.readAt !== null,
        createdAt: n.createdAt.toISOString(),
      }))}
    />
  );
}

function BellPlaceholder() {
  return (
    <span className="grid size-11 place-items-center rounded-full bg-white text-ink-muted shadow-card">
      <Bell className="size-5" aria-hidden />
    </span>
  );
}

export async function AppShell({ user, role, children }: { user: CurrentUser; role: Role; children: ReactNode }) {
  const [school, semester] = await Promise.all([getSetting("school.profile"), getActiveSemester()]);
  const homeroom =
    role === "GURU" && user.teacherId && semester
      ? (await prisma.classGroup.count({ where: { homeroomTeacherId: user.teacherId, academicYearId: semester.academicYearId } })) > 0
      : false;
  const shellUser: ShellUser = { name: user.name, username: user.username, nomorInduk: user.nomorInduk, roles: user.roles, homeroom };
  const periodLabel = semester ? semesterLabel(semester) : null;

  return (
    <div className="flex min-h-dvh">
      <a
        href="#konten"
        className="sr-only z-50 rounded-full bg-ink px-4 py-2 text-sm font-semibold text-white focus:not-sr-only focus:fixed focus:top-3 focus:left-3"
      >
        Langsung ke konten
      </a>
      <Sidebar role={role} user={shellUser} />

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 bg-canvas/85 backdrop-blur-md print:hidden">
          <div className="mx-auto flex h-[4.5rem] w-full max-w-7xl items-center gap-3 px-4 sm:px-6 lg:px-8">
            <Link href={roleHome(role)} className="shrink-0 lg:hidden" aria-label="Ke dashboard">
              <LogoMark className="size-11 rounded-2xl" />
            </Link>
            <TopbarTitle role={role} schoolName={school.name} />
            {periodLabel && (
              <span className="hidden rounded-lg bg-white px-3 py-2 text-xs font-medium text-ink-soft shadow-card md:inline-flex">
                {periodLabel}
              </span>
            )}
            <Suspense fallback={<BellPlaceholder />}>
              <Notifications userId={user.id} role={role} />
            </Suspense>
            <UserMenu user={shellUser} role={role} />
          </div>
        </header>

        <main id="konten" className="mx-auto w-full max-w-7xl flex-1 px-4 pt-2 pb-32 sm:px-6 lg:px-8 lg:pb-12 print:max-w-none print:p-0">
          {children}
        </main>
      </div>

      <BottomNav role={role} user={shellUser} />
    </div>
  );
}
