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

  const enviado = Boolean(state && "resent" in state && state.resent);

  // El acuse va ARRIBA del botón, no en lugar del botón.
  //
  // Reemplazarlo dejaba el bloque en un estado sin salida: la persona pide el
  // reenvío, ve "Listo", el mail igual no llega, vuelve a intentar el login, el
  // login le repite que la cuenta no está confirmada — y abajo sigue el "Listo"
  // de hace diez minutos, sin ningún botón para pedir otro. La única forma de
  // salir era recargar la página, que es lo último que se le ocurre a alguien
  // que ya viene peleando con esto.
  //
  // El tope de 3 cada 10 minutos ya evita el abuso, así que el botón puede
  // quedarse: si insiste de más, la respuesta es un error que lo explica.
  return (
    <form action={action} className={`mt-4 ${className ?? ""}`}>
      <input type="hidden" name="email" value={email} />
      {enviado ? (
        <p className="flex items-center justify-center gap-2 text-body-sm text-on-surface-variant mb-3">
          <Check className="size-4 text-success shrink-0" />
          Listo, te lo mandamos de nuevo a {email}.
        </p>
      ) : null}
      {state?.error ? (
        <p className="text-body-sm text-on-error-container bg-error-container rounded-lg px-3 py-2 mb-3">
          {state.error}
        </p>
      ) : null}
      <Button
        type="submit"
        variant="secondary"
        size="lg"
        block
        loading={pending}
      >
        <Mail className="size-4 shrink-0" />
        {enviado ? "Mandámelo otra vez" : "Reenviar el mail de confirmación"}
      </Button>
    </form>
  );
}
