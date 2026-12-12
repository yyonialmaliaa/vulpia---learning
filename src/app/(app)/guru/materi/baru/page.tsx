import type { Metadata } from "next";
import { CoursePicker } from "@/components/courses/course-picker";
import { requireTeacher } from "@/lib/auth/dal";

export const metadata: Metadata = { title: "Tambah materi" };

export default async function Page() {
  const user = await requireTeacher();
  return <CoursePicker teacherId={user.teacherId} title="Tambah materi" back={{ href: "/guru/materi", label: "Materi" }} target={(id) => `/guru/kelas/${id}/materi/baru`} />;
}
