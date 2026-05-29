"use client";

import Link from "next/link";
import { useActionState } from "react";
import { requestPasswordResetAction } from "../actions";
import { Loader2 } from "@/components/icons";
import { TurnstileWidget } from "@/components/turnstile-widget";

export default function ForgotPasswordPage() {
  const [state, action, pending] = useActionState(
    requestPasswordResetAction,
    null,
  );
  return (
    <div className="bg-surface-container-lowest rounded-2xl p-6 shadow-card">
      <h1 className="text-headline-lg font-bold mb-1">Recuperar contraseña</h1>
      <p className="text-body-sm text-on-surface-variant mb-6">
        Te mandamos un link a tu email para restablecerla.
      </p>
      {state && "sent" in state ? (
        <p className="text-body-md bg-primary-container/15 border border-primary-container/40 rounded-lg px-4 py-3">
          ¡Listo! Revisá tu email para continuar.
        </p>
      ) : (
        <form action={action} className="space-y-4">
          <label className="block">
            <span className="text-label-md text-on-surface-variant">Email</span>
            <input
              type="email"
              name="email"
              required
              autoComplete="email"
              className="mt-1 w-full bg-surface-container-low border border-outline-variant/60 focus:border-primary focus:outline-none rounded-xl px-4 py-3 text-body-md"
            />
          </label>
          <TurnstileWidget resetKey={state && "error" in state ? state.error : undefined} />
          {state && "error" in state && state.error ? (
            <p className="text-body-sm text-on-error-container bg-error-container rounded-lg px-3 py-2">
              {state.error}
            </p>
          ) : null}
          <button
            type="submit"
            disabled={pending}
            className="w-full bg-primary text-on-primary font-bold py-3 rounded-full flex items-center justify-center gap-2 disabled:opacity-70"
          >
            {pending && <Loader2 className="size-4 animate-spin" />}
            Enviar link
          </button>
        </form>
      )}
      <p className="text-body-sm text-center mt-6 text-on-surface-variant">
        <Link href="/iniciar-sesion" className="text-primary font-semibold">
          Volver a iniciar sesión
        </Link>
      </p>
    </div>
  );
}
