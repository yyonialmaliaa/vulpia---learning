import type { Metadata } from "next";
import { CoursePicker } from "@/components/courses/course-picker";
import { requireTeacher } from "@/lib/auth/dal";

export const metadata: Metadata = { title: "Buat kuis" };

export default async function Page() {
  const user = await requireTeacher();
  return <CoursePicker teacherId={user.teacherId} title="Buat kuis" back={{ href: "/guru/ujian", label: "Kuis & Ujian" }} target={(id) => `/guru/kelas/${id}/kuis/baru`} />;
}
