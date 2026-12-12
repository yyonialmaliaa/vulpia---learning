import type { DefaultSession } from "@auth/core/types";
import type { Role } from "@/generated/prisma/enums";

declare module "@auth/core/types" {
  interface User {
    roles?: Role[];
    sessionVersion?: number;
  }

  interface Session {
    user: { id: string; roles: Role[] } & DefaultSession["user"];
    sessionVersion: number;
    /** Waktu login dalam milidetik, untuk batas durasi sesi dari pengaturan sekolah */
    loginAt: number;
  }
}

declare module "@auth/core/jwt" {
  interface JWT {
    roles?: Role[];
    sv?: number;
    li?: number;
  }
}
