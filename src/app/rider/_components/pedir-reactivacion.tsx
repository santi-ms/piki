"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";
import { pedirReactivacionAction } from "../actions";

/**
 * El botón del rider suspendido por no entrar hace 15 días.
 *
 * No lo reactiva: manda el pedido al panel de Piki. Decirle "listo, ya estás
 * habilitado" y que después no pueda tomar nada sería peor que la suspensión.
 *
 * `yaPedido` viene del server para que al recargar la pantalla siga diciendo
 * que el pedido está en curso: sin eso el rider lo aprieta cinco veces
 * pensando que no salió.
 */
export function PedirReactivacion({ yaPedido }: { yaPedido: boolean }) {
  const [enviado, setEnviado] = useState(yaPedido);
  const [pendiente, start] = useTransition();

  if (enviado) {
    return (
      <div className="bg-surface-container-low rounded-xl px-4 py-3 text-center">
        <p className="text-body-sm font-semibold text-on-surface">
          Ya pedimos que revisen tu cuenta
        </p>
        <p className="text-label-md text-on-surface-variant mt-0.5">
          Te avisamos apenas la habiliten.
        </p>
      </div>
    );
  }

  return (
    <button
      type="button"
      disabled={pendiente}
      onClick={() =>
        start(async () => {
          const r = await pedirReactivacionAction();
          if ("error" in r) {
            toast.error(r.error);
            return;
          }
          setEnviado(true);
          toast.success("Listo, lo vamos a revisar");
        })
      }
      className="w-full bg-primary text-on-primary font-bold px-6 py-3.5 rounded-full text-body-md disabled:opacity-50"
    >
      {pendiente ? "Enviando…" : "Pedir que me habiliten de nuevo"}
    </button>
  );
}
