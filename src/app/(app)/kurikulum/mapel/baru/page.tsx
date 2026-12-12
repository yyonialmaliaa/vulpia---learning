import { ArrowLeft } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { SubjectForm } from "@/components/curriculum/subject-form";
import { Card } from "@/components/ui/card";
import { PageHeader } from "@/components/ui/page-header";
import { requireRole } from "@/lib/auth/dal";

export const metadata: Metadata = { title: "Tambah mapel" };

export default async function NewSubjectPage() {
  await requireRole("KURIKULUM");
  return (
    <>
      <Link href="/kurikulum/mapel" className="mb-3 inline-flex items-center gap-1 text-sm font-semibold text-primary-600 hover:text-primary-700">
        <ArrowLeft className="size-4" aria-hidden />
        Mata Pelajaran
      </Link>
      <PageHeader title="Tambah mapel" description="Setelah mapel dibuat, tambahkan tujuan pembelajarannya di halaman mapel." />
      <Card className="max-w-3xl">
        <SubjectForm defaults={{ code: "", name: "", group: "KEJURUAN", description: "", isActive: true }} />
      </Card>
    </>
  );
}
