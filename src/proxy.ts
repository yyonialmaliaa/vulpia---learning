import NextAuth from "next-auth";
import { NextResponse } from "next/server";
import { authConfig } from "@/auth.config";
import { ROLE_META, type Role } from "@/lib/auth/roles";

const { auth } = NextAuth(authConfig);

const ROLE_AREAS = (Object.entries(ROLE_META) as [Role, { slug: string }][]).map(
  ([role, meta]) => [`/${meta.slug}`, role] as const,
);

const within = (pathname: string, base: string) => pathname === base || pathname.startsWith(`${base}/`);

// Cek cepat dari cookie saja. Pengecekan sebenarnya (akun aktif, versi sesi, role) ada di DAL.
export default auth((request) => {
  const { pathname, search } = request.nextUrl;
  const user = request.auth?.user;

  if (!user) {
    const loginUrl = new URL("/login", request.nextUrl);
    loginUrl.searchParams.set("callbackUrl", `${pathname}${search}`);
    return NextResponse.redirect(loginUrl);
  }

  const area = ROLE_AREAS.find(([base]) => within(pathname, base));
  if (area && !user.roles?.includes(area[1])) {
    return NextResponse.redirect(new URL("/dashboard", request.nextUrl));
  }

  return NextResponse.next();
});

export const config = {
  matcher: [
    "/dashboard",
    "/ganti-password",
    "/akun-belum-lengkap",
    "/admin/:path*",
    "/guru/:path*",
    "/siswa/:path*",
    "/kurikulum/:path*",
    "/kepala-sekolah/:path*",
  ],
};
