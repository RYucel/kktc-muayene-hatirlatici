"use client";

import { useActionState } from "react";
import { AlertCircle, LockKeyhole } from "lucide-react";
import { loginAction, type LoginState } from "@/app/actions/admin";
import { SubmitButton } from "./SubmitButton";
import { btnPrimary, inputBase, labelBase } from "@/lib/ui";

export function LoginForm() {
  const [state, formAction] = useActionState<LoginState | null, FormData>(
    loginAction,
    null,
  );

  return (
    <form action={formAction} className="space-y-4">
      <div>
        <label htmlFor="admin-email" className={labelBase}>
          E-posta
        </label>
        <input
          id="admin-email"
          name="email"
          type="email"
          required
          autoComplete="username"
          className={inputBase}
          placeholder="admin@example.com"
        />
      </div>
      <div>
        <label htmlFor="admin-password" className={labelBase}>
          Şifre
        </label>
        <input
          id="admin-password"
          name="password"
          type="password"
          required
          autoComplete="current-password"
          className={inputBase}
          placeholder="••••••••••••"
        />
      </div>

      {state?.error ? (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-xl border border-danger/25 bg-danger-soft px-4 py-3 text-sm text-danger"
        >
          <AlertCircle className="mt-0.5 size-4 shrink-0" aria-hidden />
          <span>{state.error}</span>
        </div>
      ) : null}

      <SubmitButton className={`${btnPrimary} w-full`} pendingText="Giriş yapılıyor…">
        <LockKeyhole className="size-4" aria-hidden />
        Yönetim paneline gir
      </SubmitButton>
    </form>
  );
}
