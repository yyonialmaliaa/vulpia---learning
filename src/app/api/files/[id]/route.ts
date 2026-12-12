import type { NextRequest } from "next/server";
import { getCurrentUser } from "@/lib/auth/dal";
import { canViewCourse, getTeacherCourse } from "@/lib/courses/access";
import { prisma } from "@/lib/prisma";
import { storage } from "@/lib/storage";

const INLINE = new Set(["application/pdf", "image/png", "image/jpeg", "video/mp4"]);

function parseSingleByteRange(value: string | null, size: number) {
  if (!value) return null;
  // Multipart ranges are intentionally ignored; the browser can retry with a normal GET.
  if (value.includes(",")) return null;

  const match = /^bytes=(\d*)-(\d*)$/.exec(value.trim());
  if (!match || (!match[1] && !match[2])) return { invalid: true as const };

  let start: number;
  let end: number;
  if (!match[1]) {
    const suffixLength = Number(match[2]);
    if (!Number.isSafeInteger(suffixLength) || suffixLength <= 0 || size === 0) {
      return { invalid: true as const };
    }
    start = Math.max(size - suffixLength, 0);
    end = size - 1;
  } else {
    start = Number(match[1]);
    end = match[2] ? Number(match[2]) : size - 1;
    if (!Number.isSafeInteger(start) || !Number.isSafeInteger(end) || start >= size || end < start) {
      return { invalid: true as const };
    }
    end = Math.min(end, size - 1);
  }
  return { start, end };
}

export async function GET(request: NextRequest, ctx: RouteContext<"/api/files/[id]">) {
  const user = await getCurrentUser();
  if (!user) return new Response("Silakan masuk dulu.", { status: 401 });
  const { id } = await ctx.params;

  const file = await prisma.storedFile.findUnique({
    where: { id },
    select: {
      storageKey: true,
      originalName: true,
      mimeType: true,
      uploadedById: true,
      material: { select: { courseId: true, status: true } },
      assignment: { select: { courseId: true, status: true } },
      submissionAttempt: { select: { submission: { select: { studentId: true, assignment: { select: { courseId: true } } } } } },
      teachingModule: { select: { courseId: true } },
      supportTicket: { select: { reporterId: true } },
      dataExport: { select: { id: true } },
    },
  });
  if (!file) return new Response("File tidak ditemukan.", { status: 404 });

  let allowed = file.uploadedById === user.id;
  if (!allowed && file.material) allowed = await canViewCourse(user, file.material.courseId, { published: file.material.status === "PUBLISHED" });
  if (!allowed && file.assignment) allowed = await canViewCourse(user, file.assignment.courseId, { published: file.assignment.status === "PUBLISHED" });
  if (!allowed && file.submissionAttempt) {
    const submission = file.submissionAttempt.submission;
    allowed =
      submission.studentId === user.studentId ||
      user.roles.includes("KURIKULUM") ||
      user.roles.includes("KEPALA_SEKOLAH") ||
      Boolean(user.teacherId && (await getTeacherCourse(submission.assignment.courseId, user.teacherId)));
  }
  if (!allowed && file.teachingModule) {
    allowed =
      user.roles.includes("KURIKULUM") ||
      user.roles.includes("KEPALA_SEKOLAH") ||
      Boolean(user.teacherId && (await getTeacherCourse(file.teachingModule.courseId, user.teacherId)));
  }
  if (!allowed && file.supportTicket) allowed = file.supportTicket.reporterId === user.id || user.roles.includes("ADMIN");
  if (!allowed && file.dataExport) allowed = user.roles.includes("ADMIN");
  if (!allowed) return new Response("Kamu tidak punya akses ke file ini.", { status: 403 });

  const data = await storage.get(file.storageKey);
  if (!data) return new Response("File tidak ditemukan di penyimpanan.", { status: 404 });

  const inline = INLINE.has(file.mimeType) && request.nextUrl.searchParams.get("unduh") !== "1";
  const headers = new Headers({
    "Content-Type": file.mimeType,
    "Content-Disposition": `${inline ? "inline" : "attachment"}; filename*=UTF-8''${encodeURIComponent(file.originalName)}`,
    "X-Content-Type-Options": "nosniff",
    "Cache-Control": "private, no-store",
  });

  // Native browser video players use byte ranges to discover duration and seek within MP4 files.
  if (file.mimeType === "video/mp4" && inline) {
    headers.set("Accept-Ranges", "bytes");
    const range = parseSingleByteRange(request.headers.get("range"), data.length);
    if (range && "invalid" in range) {
      headers.set("Content-Range", `bytes */${data.length}`);
      return new Response(null, { status: 416, headers });
    }
    if (range) {
      const chunk = data.subarray(range.start, range.end + 1);
      headers.set("Content-Range", `bytes ${range.start}-${range.end}/${data.length}`);
      headers.set("Content-Length", String(chunk.length));
      return new Response(new Uint8Array(chunk), { status: 206, headers });
    }
    headers.set("Content-Length", String(data.length));
    return new Response(new Uint8Array(data), { status: 200, headers });
  }

  headers.set("Content-Length", String(data.length));
  // Do not apply a sandbox CSP to MP4 responses; it can interfere with native media playback.
  if (file.mimeType !== "application/pdf" && file.mimeType !== "video/mp4") {
    headers.set("Content-Security-Policy", "default-src 'none'; img-src 'self'; media-src 'self'; style-src 'unsafe-inline'; sandbox");
  }
  return new Response(new Uint8Array(data), { status: 200, headers });
}
