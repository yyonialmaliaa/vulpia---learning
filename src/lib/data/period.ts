import "server-only";
import { cache } from "react";
import { prisma } from "@/lib/prisma";

export const getActiveSemester = cache(async () => {
  return prisma.semester.findFirst({
    where: { status: "ACTIVE" },
    include: { academicYear: { select: { id: true, name: true } } },
  });
});

export function semesterLabel(semester: { type: "GANJIL" | "GENAP"; academicYear: { name: string } }) {
  return `Semester ${semester.type === "GANJIL" ? "Ganjil" : "Genap"} ${semester.academicYear.name}`;
}
