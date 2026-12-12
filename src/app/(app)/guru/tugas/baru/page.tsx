import type { Metadata } from "next";
import { CoursePicker } from "@/components/courses/course-picker";
import { requireTeacher } from "@/lib/auth/dal";

export const metadata: Metadata = { title: "Buat tugas" };

export default async function Page() {
  const user = await requireTeacher();
  return <CoursePicker teacherId={user.teacherId} title="Buat tugas" back={{ href: "/guru/tugas", label: "Tugas" }} target={(id) => `/guru/kelas/${id}/tugas/baru`} />;
}
