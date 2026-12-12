"use client";

import { ArrowRight, AtSign, Check, Phone, UserPlus, UserRound } from "lucide-react";
import Link from "next/link";
import { useActionState, useState } from "react";
import { createUser, updateUser, type UserFormState } from "@/app/(app)/admin/pengguna/actions";
import { TempPassword } from "@/components/admin/temp-password";
import { Alert } from "@/components/ui/alert";
import { Button, buttonStyles } from "@/components/ui/button";
import { FieldError, Input, Label, Select } from "@/components/ui/input";
import { ROLE_META, ROLE_ORDER, type Role } from "@/lib/auth/roles";
import { submitWith } from "@/lib/form-submit";
import { cn } from "@/lib/utils";

export type UserDefaults = { name: string; username: string; nomorInduk: string; roles: Role[]; gender: string; phone: string };

const EMPTY: UserDefaults = { name: "", username: "", nomorInduk: "", roles: ["SISWA"], gender: "", phone: "" };
const ROLE_CHOICES: Role[] = [...ROLE_ORDER].reverse();

function UserFields({ defaults, state, groups = [] }: { defaults: UserDefaults; state: UserFormState; groups?: { id: string; name: string }[] }) {
  const [roles, setRoles] = useState<Role[]>(defaults.roles);
  const [nomorInduk, setNomorInduk] = useState(defaults.nomorInduk);
  const [username, setUsername] = useState(defaults.username);
  // Username siswa ikut NIS sampai admin mengetiknya sendiri
  const [usernameTouched, setUsernameTouched] = useState(Boolean(defaults.username));
  const errors = state?.errors ?? {};
  const isStudent = roles.includes("SISWA");
  const shownUsername = usernameTouched ? username : isStudent ? nomorInduk.toLowerCase() : username;

  const toggle = (role: Role) =>
    setRoles((current) => {
      if (current.includes(role)) return current.filter((r) => r !== role);
      if (role === "SISWA") return ["SISWA"];
      return [...current.filter((r) => r !== "SISWA"), role];
    });

  const field = (name: keyof typeof errors) => ({
    "aria-invalid": errors[name] ? true : undefined,
    "aria-describedby": errors[name] ? `${name}-error` : undefined,
  });

  return (
    <div className="space-y-5">
      <fieldset aria-describedby="roles-hint roles-error">
        <legend className="mb-1.5 font-display text-sm font-semibold">Peran</legend>
        <div className="flex flex-wrap gap-2">
          {ROLE_CHOICES.map((role) => {
            const checked = roles.includes(role);
            return (
              <label
                key={role}
                className={cn(
                  "inline-flex cursor-pointer items-center gap-1.5 rounded-lg px-3 py-2 text-sm font-medium ring-1 transition has-focus-visible:ring-2 has-focus-visible:ring-primary-400",
                  checked ? "bg-ink text-white ring-ink" : "bg-white text-ink-soft ring-line hover:bg-primary-50",
                )}
              >
                <input type="checkbox" name="roles" value={role} checked={checked} onChange={() => toggle(role)} className="sr-only" />
                {checked && <Check className="size-4" aria-hidden />}
                {ROLE_META[role].label}
              </label>
            );
          })}
        </div>
        <p id="roles-hint" className="mt-1.5 text-xs text-ink-muted">
          Satu akun boleh punya beberapa peran staf, misalnya Guru dan Kurikulum. Siswa tidak bisa digabung dengan peran lain.
        </p>
        <FieldError id="roles-error" message={errors.roles} />
      </fieldset>

      <div>
        <Label htmlFor="name">Nama lengkap</Label>
        <Input id="name" name="name" icon={UserRound} defaultValue={defaults.name} autoComplete="off" required {...field("name")} />
        <p className="mt-1.5 text-xs text-ink-muted">Tulis lengkap dengan gelar untuk guru dan staf, misalnya Sri Wahyuni, S.Pd.</p>
        <FieldError id="name-error" message={errors.name} />
      </div>

      <div className="grid gap-5 sm:grid-cols-2">
        <div>
          <Label htmlFor="nomorInduk">
            {isStudent ? "NIS" : "Nomor induk"} {!isStudent && <span className="font-normal text-ink-muted">(NIP atau nomor pegawai, opsional)</span>}
          </Label>
          <Input id="nomorInduk" name="nomorInduk" value={nomorInduk} onChange={(e) => setNomorInduk(e.target.value)} inputMode="numeric" autoComplete="off" {...field("nomorInduk")} />
          <FieldError id="nomorInduk-error" message={errors.nomorInduk} />
        </div>
        <div>
          <Label htmlFor="username">Username</Label>
          <Input
            id="username"
            name="username"
            icon={AtSign}
            value={shownUsername}
            onChange={(e) => {
              setUsernameTouched(true);
              setUsername(e.target.value);
            }}
            autoComplete="off"
            autoCapitalize="none"
            spellCheck={false}
            {...field("username")}
          />
          <p className="mt-1.5 text-xs text-ink-muted">{isStudent ? "Otomatis sama dengan NIS. Boleh diganti." : "Misalnya nama depan dan belakang, seperti sri.wahyuni."}</p>
          <FieldError id="username-error" message={errors.username} />
        </div>
        {isStudent && groups.length > 0 && (
          <div>
            <Label htmlFor="classGroupId">
              Rombel <span className="font-normal text-ink-muted">(opsional)</span>
            </Label>
            <Select id="classGroupId" name="classGroupId" defaultValue="">
              <option value="">Tempatkan nanti</option>
              {groups.map((g) => (
                <option key={g.id} value={g.id}>
                  {g.name}
                </option>
              ))}
            </Select>
          </div>
        )}
        <div>
          <Label htmlFor="gender">Jenis kelamin</Label>
          <Select id="gender" name="gender" defaultValue={defaults.gender}>
            <option value="">Belum diisi</option>
            <option value="LAKI_LAKI">Laki-laki</option>
            <option value="PEREMPUAN">Perempuan</option>
          </Select>
        </div>
        <div>
          <Label htmlFor="phone">Nomor HP</Label>
          <Input id="phone" name="phone" type="tel" icon={Phone} defaultValue={defaults.phone} autoComplete="off" {...field("phone")} />
          <FieldError id="phone-error" message={errors.phone} />
        </div>
      </div>
    </div>
  );
}

function CreateForm({ onAgain, groups }: { onAgain: () => void; groups: { id: string; name: string }[] }) {
  const [state, action, pending] = useActionState(createUser, undefined);

  if (state?.created) {
    const created = state.created;
    return (
      <div className="space-y-4">
        <Alert kind="success">
          Akun <strong>{created.name}</strong> sudah dibuat. Berikan data masuk ini ke pemiliknya. Password ini hanya tampil sekali dan wajib
          diganti saat pertama masuk.
        </Alert>
        <TempPassword login={created.login} password={created.password} />
        <div className="flex flex-wrap gap-2">
          <Link href={`/admin/pengguna/${created.id}`} className={buttonStyles({ variant: "inverted" })}>
            Buka akun
            <ArrowRight aria-hidden />
          </Link>
          <Button variant="outline" onClick={onAgain}>
            <UserPlus aria-hidden />
            Tambah akun lain
          </Button>
        </div>
      </div>
    );
  }

  return (
    <form onSubmit={submitWith(action)} className="space-y-6" noValidate>
      {state?.message && <Alert kind="error">{state.message}</Alert>}
      <UserFields defaults={EMPTY} state={state} groups={groups} />
      <div className="flex flex-wrap items-center gap-3 border-t border-line pt-5">
        <Button type="submit" disabled={pending}>
          {pending ? "Membuat akun..." : "Buat akun"}
        </Button>
        <p className="text-xs text-ink-muted">Password sementara dibuat otomatis setelah akun tersimpan.</p>
      </div>
    </form>
  );
}

export function CreateUserForm({ groups = [] }: { groups?: { id: string; name: string }[] }) {
  const [round, setRound] = useState(0);
  return <CreateForm key={round} groups={groups} onAgain={() => setRound((r) => r + 1)} />;
}

export function EditUserForm({ userId, defaults }: { userId: string; defaults: UserDefaults }) {
  const [state, action, pending] = useActionState(updateUser, undefined);

  return (
    <form onSubmit={submitWith(action)} className="space-y-6" noValidate>
      <input type="hidden" name="id" value={userId} />
      {state?.message && <Alert kind={state.saved ? "success" : "error"}>{state.message}</Alert>}
      <UserFields defaults={defaults} state={state} />
      <div className="border-t border-line pt-5">
        <Button type="submit" disabled={pending}>
          {pending ? "Menyimpan..." : "Simpan perubahan"}
        </Button>
      </div>
    </form>
  );
}
