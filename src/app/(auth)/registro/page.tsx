"use client";

import { useActionState } from "react";
import Link from "next/link";
import { signupAction } from "../actions";
import { Loader2 } from "@/components/icons";

export default function SignupPage() {
  const [state, action, pending] = useActionState(signupAction, null);

  return (
    <div className="bg-surface-container-lowest rounded-2xl p-6 shadow-card">
      <h1 className="text-headline-lg font-bold mb-1">Crear cuenta</h1>
      <p className="text-body-sm text-on-surface-variant mb-6">
        Sumate a Piki y empezá a pedir en Oberá.
      </p>
      <form action={action} className="space-y-4">
        <label className="block">
          <span className="text-label-md text-on-surface-variant">
            Nombre y apellido
          </span>
          <input
            type="text"
            name="fullName"
            required
            autoComplete="name"
            className="mt-1 w-full bg-surface-container-low border border-outline-variant/60 focus:border-primary focus:outline-none rounded-xl px-4 py-3 text-body-md"
          />
        </label>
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
          Crear cuenta
        </button>
      </form>
      <p className="text-body-sm text-center mt-6 text-on-surface-variant">
        ¿Ya tenés cuenta?{" "}
        <Link href="/iniciar-sesion" className="text-primary font-semibold">
          Iniciar sesión
        </Link>
      </p>
    </div>
  );
}
