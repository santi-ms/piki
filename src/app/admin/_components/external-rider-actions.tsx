"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Bike, Loader2, X } from "@/components/icons";
import {
  assignExternalRiderAction,
  clearExternalRiderAction,
  markExternalPickedUpAction,
} from "../actions";

/**
 * Despacho con repartidor propio del comercio.
 *
 * Existe para cuando no hay riders de Piki disponibles: en vez de quedarse
 * esperando (o de saltar directo a "entregado", que dejaba al cliente sin
 * ningún estado en el medio), el comercio manda a su gente y el pedido sigue
 * el mismo recorrido — asignado, en camino, entregado.
 *
 * Apenas se asigna, el pedido sale del pool de riders de Piki. Eso es lo que
 * evita que aparezca un rider de la app en el local por un pedido que el
 * comercio ya despachó.
 */
export function ExternalRiderActions({
  slug,
  orderId,
  status,
  riderAssigned,
  isExternal,
  externalBy,
  externalCost,
  externalName,
}: {
  slug: string;
  orderId: string;
  status: string;
  riderAssigned: boolean;
  isExternal: boolean;
  externalCost: number | null;
  // 'business' = lo despachó el comercio y lo maneja él. 'piki' = la entrega
  // la coordinó Piki con un servicio tercerizado; el comercio no controla eso
  // y no puede ni marcarlo en camino ni devolverlo al pool.
  externalBy: string | null;
  externalName: string | null;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [form, setForm] = useState(false);
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [cost, setCost] = useState("");

  const ASSIGNABLE = ["preparing", "ready_for_pickup", "awaiting_rider"];
  if (!ASSIGNABLE.includes(status)) return null;
  // Si un rider de Piki ya lo tomó, este camino se cierra: el pedido es suyo.
  if (riderAssigned) return null;

  const run = (fn: () => Promise<{ ok: true } | { error: string }>, ok: string) => {
    startTransition(async () => {
      const r = await fn();
      if ("error" in r) {
        toast.error(r.error);
      } else {
        toast.success(ok);
        setForm(false);
        setName("");
        setPhone("");
        setCost("");
        router.refresh();
      }
    });
  };

  // La entrega la coordinó Piki con un servicio externo: el comercio se entera
  // pero no la maneja, así que no le damos controles sobre algo ajeno.
  if (isExternal && externalBy !== "business") {
    return (
      <p className="text-body-sm text-on-surface-variant w-full">
        Piki coordinó esta entrega con un repartidor externo. Te avisamos
        cuando la retiren.
      </p>
    );
  }

  if (isExternal) {
    return (
      <div className="w-full bg-tertiary-container/30 border border-tertiary/40 rounded-xl p-3 mt-2">
        <p className="text-body-sm font-semibold text-on-tertiary-container flex items-center gap-2">
          <Bike className="size-4" />
          Lo lleva tu repartidor
          {externalName ? `: ${externalName}` : ""}
        </p>
        {/* Lo que le cobra el repartidor no se repite acá: vive en la tarjeta
            de abajo, que es la única desde donde se puede corregir. Dos
            lugares mostrando el mismo importe con uno solo editable era pedir
            que se desincronicen a la vista. */}
        <p className="text-label-md text-on-tertiary-container/80 mt-0.5">
          Este pedido salió del pool de Piki — ningún rider nuestro lo va a
          tomar.
        </p>
        <div className="flex flex-wrap gap-2 mt-3">
          <button
            type="button"
            disabled={pending}
            onClick={() =>
              run(
                () => markExternalPickedUpAction(slug, orderId),
                "Avisamos al cliente que va en camino",
              )
            }
            className="bg-primary text-on-primary font-bold px-4 py-2.5 rounded-full text-body-sm flex items-center gap-2 disabled:opacity-60"
          >
            {pending && <Loader2 className="size-4 animate-spin" />}
            Salió con el pedido
          </button>
          <button
            type="button"
            disabled={pending}
            onClick={() =>
              run(
                () => clearExternalRiderAction(slug, orderId),
                "El pedido volvió al pool de riders",
              )
            }
            className="bg-surface-container text-on-surface-variant font-semibold px-4 py-2.5 rounded-full text-body-sm flex items-center gap-2 disabled:opacity-60"
          >
            <X className="size-4" />
            Cancelar y pedir rider de Piki
          </button>
        </div>
      </div>
    );
  }

  if (!form) {
    return (
      <button
        type="button"
        disabled={pending}
        onClick={() => setForm(true)}
        className="bg-surface-container-high text-on-surface font-semibold px-4 py-2.5 rounded-full text-body-sm flex items-center gap-2 disabled:opacity-60"
      >
        <Bike className="size-4" />
        Mando mi repartidor
      </button>
    );
  }

  return (
    <div className="w-full bg-surface-container-lowest border border-outline-variant/50 rounded-xl p-3 mt-2">
      <p className="text-body-sm font-semibold mb-1">
        Despachar con tu propio repartidor
      </p>
      <p className="text-label-md text-on-surface-variant mb-3">
        El pedido deja de estar disponible para los riders de Piki. El envío que
        cobrás en la puerta es de Piki, y nosotros te reembolsamos lo que te
        cobre tu repartidor.
      </p>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 mb-2">
        <input
          type="text"
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="Nombre (opcional)"
          className="bg-surface-container-low border border-outline-variant/60 focus:border-primary focus:outline-none rounded-xl px-3 py-2 text-body-md"
        />
        <input
          type="tel"
          value={phone}
          onChange={(e) => setPhone(e.target.value)}
          placeholder="Teléfono (opcional)"
          className="bg-surface-container-low border border-outline-variant/60 focus:border-primary focus:outline-none rounded-xl px-3 py-2 text-body-md"
        />
      </div>
      <label className="block mb-3">
        <span className="text-label-md font-semibold text-on-surface">
          ¿Cuánto te cobra tu repartidor?
        </span>
        <input
          type="number"
          inputMode="numeric"
          min={0}
          value={cost}
          onChange={(e) => setCost(e.target.value)}
          placeholder="Ej: 3500"
          className="w-full bg-surface-container-low border border-outline-variant/60 focus:border-primary focus:outline-none rounded-xl px-3 py-2 text-body-md mt-1"
        />
        <span className="text-label-md text-on-surface-variant mt-1 block">
          {cost.trim()
            ? "Te lo descontamos de tu saldo con Piki."
            : "Si lo dejás vacío contamos $0 y el envío que cobraste te queda como deuda con Piki."}
        </span>
      </label>
      <div className="flex gap-2 justify-end">
        <button
          type="button"
          onClick={() => setForm(false)}
          disabled={pending}
          className="px-4 py-2 rounded-full text-body-sm font-semibold bg-surface-container text-on-surface-variant disabled:opacity-60"
        >
          Cancelar
        </button>
        <button
          type="button"
          disabled={pending}
          onClick={() =>
            run(
              () =>
                assignExternalRiderAction(
                  slug,
                  orderId,
                  name,
                  phone,
                  cost.trim() ? Number(cost) : undefined,
                ),
              "Despachado con tu repartidor",
            )
          }
          className="bg-primary text-on-primary px-4 py-2 rounded-full text-body-sm font-bold flex items-center gap-2 disabled:opacity-60"
        >
          {pending && <Loader2 className="size-4 animate-spin" />}
          Confirmar
        </button>
      </div>
    </div>
  );
}
