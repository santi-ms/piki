"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Loader2 } from "@/components/icons";
import { buttonClasses } from "@/components/ui/button";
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

// Los mismos cuatro atajos que el detalle. El motivo es lo único que el cliente
// va a leer cuando le rechazan el pedido, así que rechazar desde acá no puede
// ser más barato que rechazar desde el detalle: antes esta pantalla mandaba el
// rechazo SIN motivo y el cliente se quedaba sin explicación.
const MOTIVOS = [
  "Nos quedamos sin stock de un producto del pedido",
  "Estamos con la cocina al límite en este momento",
  "Ya cerramos por hoy",
  "No llegamos a preparar el pedido a tiempo",
] as const;

const CORTOS = ["Sin stock", "Cocina al límite", "Ya cerramos", "No llego a tiempo"];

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
  const [eligiendoMotivo, setEligiendoMotivo] = useState(false);

  const run = (
    fn: () => Promise<{ ok: true } | { error: string }>,
    ok: string,
    siFalla: string,
  ) => {
    startTransition(async () => {
      try {
        const r = await fn();
        if ("error" in r) {
          toast.error(r.error);
        } else {
          toast.success(ok);
        }
      } catch {
        // Sin este catch, una llamada que nunca llega al servidor (sin señal,
        // el caso más común en un local) dejaba de girar el botón y no decía
        // NADA: el comercio asumía que había aceptado. El mensaje apunta al
        // estado real del pedido, no al error técnico.
        toast.error(siFalla);
      }
      router.refresh();
    });
  };

  if (status === "pending_business") {
    return (
      <div className="mt-3">
        <div className="flex gap-2">
          <button
            type="button"
            disabled={pending}
            onClick={() =>
              run(
                () => acceptOrderAction(slug, orderId),
                "Pedido aceptado",
                "No pudimos conectar. El pedido sigue SIN aceptar.",
              )
            }
            className={buttonClasses({ size: "md", className: "flex-1" })}
          >
            {pending && <Loader2 className="size-4 animate-spin" />}
            Aceptar
          </button>
          <button
            type="button"
            disabled={pending}
            onClick={() => setEligiendoMotivo((v) => !v)}
            aria-expanded={eligiendoMotivo}
            className={buttonClasses({
              variant: "secondary",
              size: "md",
              className: "flex-1",
            })}
          >
            {eligiendoMotivo ? "Cancelar" : "Rechazar"}
          </button>
        </div>

        {/* Los motivos aparecen ABAJO y no reemplazando al botón que se acaba
            de tocar. Antes el "¿Confirmás?" salía justo donde estaba
            "Rechazar", así que un doble toque —o un dedo que rebota— rechazaba
            el pedido sin querer y sin motivo. */}
        {eligiendoMotivo && (
          <div className="mt-2 rounded-xl bg-surface-container p-2.5">
            <p className="text-label-md text-on-surface-variant mb-2">
              ¿Por qué? El cliente lo va a ver.
            </p>
            <div className="flex flex-col gap-1.5">
              {MOTIVOS.map((motivo, i) => (
                <button
                  key={motivo}
                  type="button"
                  disabled={pending}
                  onClick={() =>
                    run(
                      () => rejectOrderAction(slug, orderId, motivo),
                      "Pedido rechazado",
                      "No pudimos conectar. El pedido sigue SIN rechazar.",
                    )
                  }
                  className="min-h-11 px-3 rounded-lg bg-surface-container-lowest text-body-sm font-semibold text-on-surface text-left disabled:opacity-60"
                >
                  {CORTOS[i]}
                </button>
              ))}
            </div>
          </div>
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
            run(
              () => markReadyAction(slug, orderId),
              "Marcado como listo",
              "No pudimos conectar. El pedido sigue en preparación.",
            )
          }
          className={buttonClasses({ size: "md", block: true })}
        >
          {pending && <Loader2 className="size-4 animate-spin" />}
          Listo para retiro
        </button>
      </div>
    );
  }

  return null;
}
