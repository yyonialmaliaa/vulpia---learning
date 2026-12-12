import { ArrowLeft } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ClassGroupForm } from "@/components/admin/class-group-form";
import { Card } from "@/components/ui/card";
import { PageHeader } from "@/components/ui/page-header";
import { classGroupFormOptions } from "@/lib/admin/class-group-options";
import { suggestClassName } from "@/lib/admin/class-groups";
import { requireRole } from "@/lib/auth/dal";
import { prisma } from "@/lib/prisma";

export const metadata: Metadata = { title: "Tambah rombel" };

export default async function NewClassGroupPage({ searchParams }: PageProps<"/admin/rombel/baru">) {
  await requireRole("ADMIN");
  const { tahun } = await searchParams;
  const year = await prisma.academicYear.findFirst({
    where: typeof tahun === "string" ? { id: tahun } : { status: "ACTIVE" },
    select: { id: true, name: true, status: true },
  });
  if (!year || year.status === "ARCHIVED") redirect("/admin/rombel");

  const options = await classGroupFormOptions(year.id);
  const firstMajor = options.majors[0];

  return (
    <>
      <Link href={`/admin/rombel?tahun=${year.id}`} className="mb-3 inline-flex items-center gap-1 text-sm font-semibold text-primary-600 hover:text-primary-700">
        <ArrowLeft className="size-4" aria-hidden />
        Kelas & Rombel
      </Link>
      <PageHeader title="Tambah rombel" description={`Untuk tahun ajaran ${year.name}. Setelah rombel dibuat, tambahkan siswanya dari halaman rombel.`} />
      <Card className="max-w-3xl">
        <ClassGroupForm
          mode="create"
          academicYearId={year.id}
          defaults={{
            name: suggestClassName(10, firstMajor?.code, options.existingNames),
            gradeLevel: 10,
            majorId: firstMajor?.id ?? "",
            room: "",
            homeroomTeacherId: "",
          }}
          {...options}
        />
      </Card>
    </>
  );
}
