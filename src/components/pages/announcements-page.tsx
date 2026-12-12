import { PenLine } from "lucide-react";
import { AnnouncementFeed } from "@/components/announcements/announcement-feed";
import { AnnouncementForm } from "@/components/announcements/announcement-form";
import { Alert } from "@/components/ui/alert";
import { ButtonLink } from "@/components/ui/button";
import { Card, CardHeader } from "@/components/ui/card";
import { FilterChips } from "@/components/ui/filter-chips";
import { PageHeader } from "@/components/ui/page-header";
import { feedCourseIds, getAnnouncementFeed, type FeedFilter, type FeedRole } from "@/lib/announcements";
import type { CurrentUser } from "@/lib/auth/dal";
import { ROLE_META } from "@/lib/auth/roles";
import { getActiveSemester } from "@/lib/data/period";
import { audienceKey } from "@/lib/labels";
import { prisma } from "@/lib/prisma";

const NOTICE: Record<string, string> = {
  baru: "Pengumuman terkirim. Penerima sudah mendapat notifikasi.",
  ubah: "Perubahan pengumuman tersimpan.",
  hapus: "Pengumuman dihapus.",
};

const DESCRIPTION: Record<FeedRole, string> = {
  SISWA: "Pengumuman dari sekolah dan dari guru di kelas yang kamu ikuti.",
  GURU: "Pengumuman sekolah untuk guru, dan pengumuman yang kamu kirim ke kelas yang kamu ampu.",
  KEPALA_SEKOLAH: "Pengumuman untuk seluruh warga sekolah, siswa saja, atau guru saja.",
};

export async function AnnouncementsPage({ role, user, query }: { role: FeedRole; user: CurrentUser; query: Record<string, string | string[] | undefined> }) {
  const base = `/${ROLE_META[role].slug}/pengumuman`;
  const filter: FeedFilter = role === "KEPALA_SEKOLAH" ? "sekolah" : query.filter === "sekolah" || query.filter === "kelas" ? query.filter : "semua";
  const courseIds = await feedCourseIds(role, user);
  const items = await getAnnouncementFeed(role, courseIds, filter);
  const manageAs = role === "SISWA" ? undefined : role;

  let form = null;
  if (manageAs) {
    const editing = typeof query.ubah === "string" ? await prisma.announcement.findFirst({ where: { id: query.ubah, authorId: user.id } }) : null;
    let courses: { id: string; label: string }[] = [];
    if (role === "GURU" && user.teacherId) {
      const semester = await getActiveSemester();
      const rows = await prisma.course.findMany({
        where: { teacherId: user.teacherId, semesterId: semester?.id ?? "", isArchived: false },
        orderBy: [{ classGroup: { name: "asc" } }, { subject: { name: "asc" } }],
        select: { id: true, subject: { select: { name: true } }, classGroup: { select: { name: true } } },
      });
      courses = rows.map((c) => ({ id: c.id, label: `${c.subject.name} · ${c.classGroup.name}` }));
    }
    form = (
      <Card id="form" className="scroll-mt-28 xl:sticky xl:top-24">
        <CardHeader title={editing ? "Ubah pengumuman" : role === "GURU" ? "Kirim pengumuman kelas" : "Kirim pengumuman sekolah"} />
        <AnnouncementForm
          key={editing?.id ?? "baru"}
          as={manageAs}
          courses={courses}
          cancelHref={editing ? base : undefined}
          defaults={{
            id: editing?.id,
            title: editing?.title ?? "",
            content: editing?.content ?? "",
            courseId: editing?.courseId ?? "",
            audience: audienceKey(editing?.audienceRoles ?? []),
            isPinned: editing?.isPinned ?? false,
          }}
        />
      </Card>
    );
  }

  const notice = typeof query.disimpan === "string" ? NOTICE[query.disimpan] : undefined;
  const feed = (
    <AnnouncementFeed
      items={items}
      userId={user.id}
      manageAs={manageAs}
      editHref={(id) => `${base}?ubah=${id}#form`}
      showAudience={role === "KEPALA_SEKOLAH"}
      emptyText={filter === "kelas" ? "Belum ada pengumuman kelas." : "Belum ada pengumuman."}
    />
  );

  return (
    <>
      <PageHeader
        title="Pengumuman"
        description={DESCRIPTION[role]}
        actions={
          manageAs && (
            <ButtonLink href="#form" className="xl:hidden">
              <PenLine aria-hidden />
              Tulis pengumuman
            </ButtonLink>
          )
        }
      />
      {notice && (
        <Alert kind="success" className="mb-6">
          {notice}
        </Alert>
      )}
      {role !== "KEPALA_SEKOLAH" && (
        <div className="mb-6">
          <FilterChips
            label="Saring pengumuman"
            surface="white"
            chips={[
              { key: "semua", label: "Semua", href: base, active: filter === "semua" },
              { key: "sekolah", label: "Sekolah", href: `${base}?filter=sekolah`, active: filter === "sekolah" },
              { key: "kelas", label: role === "GURU" ? "Kelasku" : "Kelas", href: `${base}?filter=kelas`, active: filter === "kelas" },
            ]}
          />
        </div>
      )}
      {form ? (
        <div className="grid gap-6 xl:grid-cols-12">
          <div className="min-w-0 xl:col-span-7">{feed}</div>
          <div className="min-w-0 xl:col-span-5">{form}</div>
        </div>
      ) : (
        <div className="max-w-3xl">{feed}</div>
      )}
    </>
  );
}
