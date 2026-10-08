"use client";

import { useActionState } from "react";
import { resetPasswordAction } from "../actions";
import { Button } from "@/components/ui/button";

export default function ResetPasswordPage() {
  const [state, action, pending] = useActionState(resetPasswordAction, null);
  return (
    <div>
      <h1 className="d dia-titulo">Nueva contraseña</h1>
      <p className="dia-bajada mb-7">
        Elegí una contraseña nueva para tu cuenta.
      </p>
      <form action={action} className="space-y-4">
        <label className="block">
          <span className="text-label-md text-on-surface-variant">
            Contraseña
          </span>
          <input
            type="password"
            name="password"
            required
            minLength={8}
            autoComplete="new-password"
            className="mt-1 w-full bg-surface-container-low border border-outline-variant/60 focus:border-primary focus:outline-none rounded-xl px-4 py-3 text-body-md"
          />
          <span className="text-label-md text-on-surface-variant mt-1 inline-block">
            Mínimo 8 caracteres.
          </span>
        </label>
        {state?.error ? (
          <p className="text-body-sm text-on-error-container bg-error-container rounded-lg px-3 py-2">
            {state.error}
          </p>
        ) : null}
        <Button type="submit" size="lg" block loading={pending} className="dia-btn">
          Guardar contraseña
        </Button>
      </form>
    </div>
  );
}
