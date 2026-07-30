"use client";

import { useTransition } from "react";
import { setAvailabilityAction } from "../actions";
import { Loader2 } from "@/components/icons";

export function AvailabilityToggle({ current }: { current: string }) {
  const [pending, startTransition] = useTransition();
  const isOnline = current === "online" || current === "on_delivery";
  const enEntrega = current === "on_delivery";

  return (
    <div className="flex flex-col items-start gap-1">
      <button
        type="button"
        // Es un interruptor de dos estados, no un botón que dispara una acción:
        // sin role/aria-pressed, un lector de pantalla anuncia "Disponible,
        // botón" sin decir si eso es el estado actual o lo que va a pasar.
        role="switch"
        aria-checked={isOnline}
        aria-describedby={enEntrega ? "availability-hint" : undefined}
        disabled={pending || enEntrega}
        onClick={() =>
          startTransition(async () => {
            await setAvailabilityAction(isOnline ? "offline" : "online");
          })
        }
        className={`px-5 min-h-[48px] rounded-full text-body-md font-semibold flex items-center gap-2 ${
          isOnline
            ? // text-success sobre bg-success/15 daba 2,56:1 — por debajo de la
              // mitad del mínimo, en el indicador más importante del tablero.
              // El par container/on-container está pensado justo para esto.
              "bg-success-container text-on-success-container"
            : "bg-surface-container text-on-surface-variant"
        } disabled:opacity-60`}
      >
        {pending && <Loader2 className="size-4 animate-spin" />}
        <span
          className={`size-2 rounded-full ${
            isOnline ? "bg-success" : "bg-on-surface-variant"
          }`}
        />
        {enEntrega ? "En entrega" : isOnline ? "Disponible" : "Offline"}
      </button>
      {/* Con una entrega en curso el botón queda inerte y sólo cambiaba de
          texto: nada explicaba por qué no se podía tocar. */}
      {enEntrega && (
        <span
          id="availability-hint"
          className="text-label-md text-on-surface-variant"
        >
          Terminá la entrega en curso para poder ponerte offline.
        </span>
      )}
    </div>
  );
}
