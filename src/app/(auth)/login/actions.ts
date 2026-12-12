"use server";

import { AuthError, CredentialsSignin } from "next-auth";
import { signIn } from "@/auth";

export type LoginState = { error?: string; identifier?: string } | undefined;

const MESSAGES: Record<string, string> = {
  invalid: "Username atau password belum cocok.",
  inactive: "Akun ini sedang dinonaktifkan. Hubungi admin sekolah kalau menurutmu ini keliru.",
  rate_limited: "Terlalu banyak percobaan gagal. Tunggu sekitar 15 menit, lalu coba lagi.",
};

/** Hanya izinkan alamat di dalam aplikasi supaya tidak bisa dipakai untuk open redirect */
function safeCallback(value: FormDataEntryValue | null) {
  if (typeof value !== "string" || !value.startsWith("/") || value.startsWith("//") || value.startsWith("/\\")) {
    return "/dashboard";
  }
  return value;
}

export async function login(_: LoginState, formData: FormData): Promise<LoginState> {
  const identifier = String(formData.get("identifier") ?? "").trim();
  const password = String(formData.get("password") ?? "");
  if (!identifier || !password) {
    return { error: "Isi username dan password.", identifier };
  }

  try {
    await signIn("credentials", { identifier, password, redirectTo: safeCallback(formData.get("callbackUrl")) });
  } catch (error) {
    if (error instanceof CredentialsSignin) {
      return { error: MESSAGES[error.code] ?? MESSAGES.invalid, identifier };
    }
    if (error instanceof AuthError) {
      return { error: "Ada kendala saat masuk. Coba lagi sebentar lagi.", identifier };
    }
    throw error;
  }
}
