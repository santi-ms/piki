"use client";

import { useActionState } from "react";
import { resetPasswordAction } from "../actions";
import { Loader2 } from "@/components/icons";

export default function ResetPasswordPage() {
  const [state, action, pending] = useActionState(resetPasswordAction, null);
  return (
    <div className="bg-surface-container-lowest rounded-2xl p-6 shadow-card">
      <h1 className="text-headline-lg font-bold mb-1">Nueva contraseña</h1>
      <p className="text-body-sm text-on-surface-variant mb-6">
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
        <button
          type="submit"
          disabled={pending}
          className="w-full bg-primary text-on-primary font-bold py-3 rounded-full flex items-center justify-center gap-2 disabled:opacity-70"
        >
          {pending && <Loader2 className="size-4 animate-spin" />}
          Guardar contraseña
        </button>
      </form>
    </div>
  );
}
