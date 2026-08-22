"use client";

import { useActionState } from "react";
import { Mail, Check } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { resendConfirmationAction } from "../actions";

/**
 * "Reenviame el mail de confirmación".
 *
 * Aparece en dos lugares: debajo del login cuando la cuenta existe pero no
 * está confirmada, y en la pantalla de "Revisá tu email" recién registrado.
 * Son los dos momentos en que la persona se queda esperando un mail que capaz
 * nunca llegó.
 */
export function ReenviarConfirmacion({
  email,
  className,
}: {
  email: string;
  className?: string;
}) {
  const [state, action, pending] = useActionState(
    resendConfirmationAction,
    null,
  );

  if (state && "resent" in state && state.resent) {
    return (
      <p
        className={`flex items-center justify-center gap-2 text-body-sm text-on-surface-variant mt-4 ${className ?? ""}`}
      >
        <Check className="size-4 text-success shrink-0" />
        Listo, te lo mandamos de nuevo a {state.email}.
      </p>
    );
  }

  return (
    <form action={action} className={`mt-4 ${className ?? ""}`}>
      <input type="hidden" name="email" value={email} />
      {state?.error ? (
        <p className="text-body-sm text-on-error-container bg-error-container rounded-lg px-3 py-2 mb-3">
          {state.error}
        </p>
      ) : null}
      <Button type="submit" variant="secondary" size="lg" block loading={pending}>
        <Mail className="size-4 shrink-0" />
        Reenviar el mail de confirmación
      </Button>
    </form>
  );
}
