"use client";

import { useActionState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense } from "react";
import { loginAction } from "../actions";
import { Loader2 } from "@/components/icons";
import { GoogleAuthButton } from "../_components/google-auth-button";
import { TurnstileWidget } from "@/components/turnstile-widget";

function LoginForm() {
  const [state, action, pending] = useActionState(loginAction, null);
  const params = useSearchParams();
  const next = params.get("next") ?? "";

  return (
    <div className="bg-surface-container-lowest rounded-2xl p-6 shadow-card">
      <h1 className="text-headline-lg font-bold mb-1">¡Hola de nuevo!</h1>
      <p className="text-body-sm text-on-surface-variant mb-6">
        Iniciá sesión para seguir pidiendo en tu ciudad.
      </p>

      <GoogleAuthButton next={next || undefined} />

      <div className="flex items-center gap-3 my-5 text-label-md text-on-surface-variant">
        <span className="flex-1 h-px bg-outline-variant/60" />
        <span>o con tu email</span>
        <span className="flex-1 h-px bg-outline-variant/60" />
      </div>

      <form action={action} className="space-y-4">
        {next && <input type="hidden" name="next" value={next} />}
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
            autoComplete="current-password"
            className="mt-1 w-full bg-surface-container-low border border-outline-variant/60 focus:border-primary focus:outline-none rounded-xl px-4 py-3 text-body-md"
          />
        </label>
        <TurnstileWidget resetKey={state?.error} />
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
          Ingresar
        </button>
      </form>
      <div className="mt-4 text-center">
        <Link
          href="/recuperar"
          className="text-body-sm text-on-surface-variant hover:text-on-surface"
        >
          ¿Olvidaste tu contraseña?
        </Link>
      </div>
      <p className="text-body-sm text-center mt-4 text-on-surface-variant">
        ¿No tenés cuenta?{" "}
        <Link
          href={next ? `/registro?next=${encodeURIComponent(next)}` : "/registro"}
          className="text-primary font-semibold"
        >
          Registrate
        </Link>
      </p>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense fallback={null}>
      <LoginForm />
    </Suspense>
  );
}
