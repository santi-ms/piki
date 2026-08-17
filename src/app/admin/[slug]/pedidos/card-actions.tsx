"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Loader2 } from "@/components/icons";
import {
  acceptOrderAction,
  rejectOrderAction,
  markReadyAction,
} from "../../actions";

// Acciones rápidas sobre la tarjeta del listado. Antes aceptar un pedido
// obligaba a entrar al detalle: un clic de más justo en el momento de más
// apuro. Acá van SOLO las decisiones del flujo feliz, contextuales al estado
// — nada de mostrar los tres botones en todos los pedidos: "Aceptar" sobre un
// pedido ya aceptado no es una acción, es un bug esperando dedo.
//
// Todo lo demás (extender tiempo, rider propio, chat) sigue en el detalle.
export function CardActions({
  slug,
  orderId,
  status,
}: {
  slug: string;
  orderId: string;
  status: string;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  // Rechazar reembolsa si estaba pagado: pide un segundo tap, no un modal.
  const [confirmandoRechazo, setConfirmandoRechazo] = useState(false);

  const run = (fn: () => Promise<{ ok: true } | { error: string }>, ok: string) => {
    startTransition(async () => {
      const r = await fn();
      if ("error" in r) {
        toast.error(r.error);
      } else {
        toast.success(ok);
      }
      router.refresh();
    });
  };

  if (status === "pending_business") {
    return (
      <div className="flex gap-2 mt-3">
        <button
          type="button"
          disabled={pending}
          onClick={() => run(() => acceptOrderAction(slug, orderId), "Pedido aceptado")}
          className="flex-1 bg-primary text-on-primary font-bold py-2.5 rounded-full text-body-sm flex items-center justify-center gap-2 disabled:opacity-60"
        >
          {pending && <Loader2 className="size-4 animate-spin" />}
          Aceptar
        </button>
        {confirmandoRechazo ? (
          <button
            type="button"
            disabled={pending}
            onClick={() =>
              run(() => rejectOrderAction(slug, orderId), "Pedido rechazado")
            }
            className="flex-1 bg-error text-on-error font-bold py-2.5 rounded-full text-body-sm disabled:opacity-60"
          >
            ¿Confirmás?
          </button>
        ) : (
          <button
            type="button"
            disabled={pending}
            onClick={() => setConfirmandoRechazo(true)}
            className="flex-1 border border-outline-variant text-on-surface-variant font-semibold py-2.5 rounded-full text-body-sm disabled:opacity-60"
          >
            Rechazar
          </button>
        )}
      </div>
    );
  }

  if (status === "preparing") {
    return (
      <div className="mt-3">
        <button
          type="button"
          disabled={pending}
          onClick={() =>
            run(() => markReadyAction(slug, orderId), "Marcado como listo")
          }
          className="w-full bg-primary text-on-primary font-bold py-2.5 rounded-full text-body-sm flex items-center justify-center gap-2 disabled:opacity-60"
        >
          {pending && <Loader2 className="size-4 animate-spin" />}
          Listo para retiro
        </button>
      </div>
    );
  }

  return null;
}
