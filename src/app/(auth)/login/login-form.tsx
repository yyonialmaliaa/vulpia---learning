"use client";

import { useActionState } from "react";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input, Label } from "@/components/ui/input";
import { PasswordInput } from "@/components/ui/password-input";
import { login } from "./actions";

export function LoginForm({ callbackUrl }: { callbackUrl?: string }) {
  const [state, action, pending] = useActionState(login, undefined);
  return (
    <form action={action} className="space-y-4">
      {state?.error && <Alert kind="error">{state.error}</Alert>}
      {callbackUrl && <input type="hidden" name="callbackUrl" value={callbackUrl} />}
      <div>
        <Label htmlFor="identifier">Username</Label>
        <Input id="identifier" name="identifier" autoComplete="username" autoCapitalize="none" spellCheck={false} defaultValue={state?.identifier} required />
      </div>
      <div>
        <Label htmlFor="password">Password</Label>
        <PasswordInput id="password" name="password" autoComplete="current-password" required />
      </div>
      <Button type="submit" size="lg" disabled={pending} className="w-full">
        {pending ? "Memeriksa..." : "Masuk"}
      </Button>
      <p className="text-sm text-ink-muted">Lupa username atau password? Hubungi admin sekolah.</p>
    </form>
  );
}
