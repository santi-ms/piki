"use client";

import Link from "next/link";
import { useActionState } from "react";
import { requestPasswordResetAction } from "../actions";
import { Button } from "@/components/ui/button";

export default function ForgotPasswordPage() {
  const [state, action, pending] = useActionState(
    requestPasswordResetAction,
    null,
  );
  return (
    <div>
      <h1 className="d dia-titulo">Recuperar contraseña</h1>
      <p className="dia-bajada mb-7">
        Te mandamos un link a tu email para restablecerla.
      </p>
      {state && "sent" in state ? (
        <p className="dia-nota">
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
          {state && "error" in state && state.error ? (
            <p className="text-body-sm text-on-error-container bg-error-container rounded-lg px-3 py-2">
              {state.error}
            </p>
          ) : null}
          <Button type="submit" size="lg" block loading={pending} className="dia-btn">
            Enviar link
          </Button>
        </form>
      )}
      <p className="text-body-sm text-center mt-6 text-on-surface-variant">
        <Link href="/iniciar-sesion" className="dia-link">
          Volver a iniciar sesión
        </Link>
      </p>
    </div>
  );
}
