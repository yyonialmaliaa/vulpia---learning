import "server-only";
import { ROLE_ORDER } from "@/lib/auth/roles";
import { addDays, startOfWibDay, wibDate } from "@/lib/datetime";
import { getActiveSemester } from "@/lib/data/period";
import { prisma } from "@/lib/prisma";
import { getSetting } from "@/lib/settings";

const dayKey = (date: Date) => date.toISOString().slice(0, 10);

export async function getAdminDashboard() {
  const now = new Date();
  const today = wibDate(now);
  const [semester, loginPolicy, uploadLimits] = await Promise.all([
    getActiveSemester(),
    getSetting("security.login"),
    getSetting("upload.limits"),
  ]);
  const lockSince = new Date(now.getTime() - loginPolicy.lockMinutes * 60_000);
  const since14 = startOfWibDay(addDays(today, -13));
  const since7 = startOfWibDay(addDays(today, -6));

  const pingStart = performance.now();
  await prisma.$queryRaw`SELECT 1`;
  const dbLatency = Math.round(performance.now() - pingStart);

  const [
    totalUsers,
    activeUsers,
    roleCounts,
    inactiveCount,
    mustChange,
    neverLoggedIn,
    unplaced,
    locked,
    master,
    loginsDaily,
    tickets,
    ticketCounts,
    auditLogs,
    storage,
  ] = await Promise.all([
    prisma.user.count(),
    prisma.user.count({ where: { isActive: true } }),
    Promise.all(ROLE_ORDER.map((role) => prisma.user.count({ where: { isActive: true, roles: { has: role } } }))),
    prisma.user.count({ where: { isActive: false } }),
    prisma.user.findMany({
      where: { isActive: true, mustChangePassword: true },
      select: { id: true, name: true, nomorInduk: true },
      take: 5,
    }),
    prisma.user.count({ where: { isActive: true, lastLoginAt: null } }),
    semester
      ? prisma.student.findMany({
          where: {
            status: "AKTIF",
            user: { isActive: true },
            enrollments: { none: { academicYearId: semester.academicYearId } },
          },
          select: { id: true, user: { select: { name: true, nomorInduk: true } } },
          take: 5,
        })
      : [],
    prisma.loginEvent.groupBy({
      by: ["identifier"],
      where: { success: false, createdAt: { gte: lockSince } },
      _count: { _all: true },
      having: { identifier: { _count: { gte: loginPolicy.maxFailedAttempts } } },
    }),
    Promise.all([
      prisma.student.count({ where: { status: "AKTIF", user: { isActive: true } } }),
      prisma.teacher.count({ where: { user: { isActive: true } } }),
      semester ? prisma.classGroup.count({ where: { academicYearId: semester.academicYearId } }) : 0,
      prisma.subject.count({ where: { isActive: true } }),
      prisma.major.count({ where: { isActive: true } }),
    ]),
    prisma.$queryRaw<{ day: Date; success: bigint; failed: bigint }[]>`
      SELECT (("createdAt" AT TIME ZONE 'UTC') AT TIME ZONE 'Asia/Jakarta')::date AS day,
             COUNT(*) FILTER (WHERE "success") AS success,
             COUNT(*) FILTER (WHERE NOT "success") AS failed
      FROM "LoginEvent"
      WHERE "createdAt" >= ${since14}
      GROUP BY 1 ORDER BY 1`,
    prisma.supportTicket.findMany({
      where: { status: { in: ["OPEN", "IN_PROGRESS"] } },
      orderBy: [{ priority: "desc" }, { createdAt: "asc" }],
      take: 4,
      select: {
        id: true,
        title: true,
        status: true,
        priority: true,
        createdAt: true,
        reporter: { select: { name: true } },
      },
    }),
    prisma.supportTicket.groupBy({ by: ["status"], _count: { _all: true } }),
    prisma.auditLog.findMany({
      orderBy: { createdAt: "desc" },
      take: 6,
      select: { id: true, action: true, summary: true, createdAt: true, actor: { select: { name: true } } },
    }),
    prisma.storedFile.aggregate({ _sum: { size: true }, _count: { _all: true } }),
  ]);

  const byDay = new Map(loginsDaily.map((row) => [dayKey(row.day), row]));
  const logins = Array.from({ length: 14 }, (_, i) => {
    const day = addDays(today, i - 13);
    const row = byDay.get(dayKey(day));
    return { day, success: Number(row?.success ?? 0), failed: Number(row?.failed ?? 0) };
  });
  const last7 = logins.filter((entry) => startOfWibDay(entry.day) >= since7);
  const ticketCount = Object.fromEntries(ticketCounts.map((row) => [row.status, row._count._all]));

  type Reason = { label: string; tone: "peach" | "red" | "periwinkle" };
  const attentionMap = new Map<string, { key: string; name: string; detail: string | null; reasons: Reason[] }>();
  const flag = (key: string, name: string, detail: string | null, reason: Reason) => {
    const entry = attentionMap.get(key) ?? { key, name, detail, reasons: [] };
    entry.reasons.push(reason);
    attentionMap.set(key, entry);
  };
  for (const s of unplaced) flag(`user-${s.user.nomorInduk ?? s.id}`, s.user.name, s.user.nomorInduk ? `NIS ${s.user.nomorInduk}` : null, { label: "Belum masuk rombel", tone: "peach" });
  for (const u of mustChange) flag(`user-${u.nomorInduk ?? u.id}`, u.name, u.nomorInduk, { label: "Belum ganti password awal", tone: "periwinkle" });
  for (const l of locked) flag(`login-${l.identifier}`, l.identifier, `${l._count._all} kali gagal`, { label: "Login diblokir sementara", tone: "red" });
  const attention = [...attentionMap.values()];

  return {
    semester,
    totalUsers,
    activeUsers,
    roles: ROLE_ORDER.map((role, i) => ({ role, count: roleCounts[i] })),
    inactiveCount,
    neverLoggedIn,
    attention,
    attentionCount: attention.length,
    master: { students: master[0], teachers: master[1], classGroups: master[2], subjects: master[3], majors: master[4] },
    logins,
    loginSuccess7: last7.reduce((sum, d) => sum + d.success, 0),
    loginFailed7: last7.reduce((sum, d) => sum + d.failed, 0),
    tickets,
    ticketOpen: (ticketCount.OPEN ?? 0) + (ticketCount.IN_PROGRESS ?? 0),
    ticketInProgress: ticketCount.IN_PROGRESS ?? 0,
    auditLogs,
    storage: { bytes: storage._sum.size ?? 0, files: storage._count._all, maxSizeMb: uploadLimits.maxSizeMb },
    dbLatency,
  };
}
