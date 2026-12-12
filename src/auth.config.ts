import type { NextAuthConfig } from "next-auth";

/**
 * Konfigurasi yang aman dipakai di proxy: tanpa database dan tanpa bcrypt.
 * Provider kredensial ditambahkan di auth.ts.
 */
export const authConfig = {
  pages: { signIn: "/login" },
  // Batas atas cookie. Durasi sebenarnya diatur admin di Pengaturan dan dicek di getCurrentUser
  session: { strategy: "jwt", maxAge: 60 * 60 * 72 },
  trustHost: true,
  providers: [],
  callbacks: {
    jwt({ token, user }) {
      if (user) {
        token.roles = user.roles;
        token.sv = user.sessionVersion;
        token.li = Date.now();
      }
      // Pembaruan sesi dari klien (trigger "update") sengaja tidak diproses
      return token;
    },
    session({ session, token }) {
      session.user.id = token.sub ?? "";
      session.user.roles = token.roles ?? [];
      session.sessionVersion = token.sv ?? 0;
      session.loginAt = token.li ?? 0;
      return session;
    },
  },
  logger: {
    error(error) {
      if ((error as { type?: string }).type === "CredentialsSignin") return;
      console.error(error);
    },
  },
} satisfies NextAuthConfig;
