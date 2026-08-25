"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Bike, X } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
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
          <Button
            type="button"
            loading={pending}
            onClick={() =>
              run(
                () => markExternalPickedUpAction(slug, orderId),
                "Avisamos al cliente que va en camino",
              )
            }
          >
            Salió con el pedido
          </Button>
          <Button
            type="button"
            variant="secondary"
            disabled={pending}
            onClick={() =>
              run(
                () => clearExternalRiderAction(slug, orderId),
                "El pedido volvió al pool de riders",
              )
            }
          >
            <X className="size-4" />
            Cancelar y pedir rider de Piki
          </Button>
        </div>
      </div>
    );
  }

  if (!form) {
    return (
      <Button
        type="button"
        variant="secondary"
        disabled={pending}
        onClick={() => setForm(true)}
      >
        <Bike className="size-4" />
        Mando mi repartidor
      </Button>
    );
  }

  return (
    <div className="w-full bg-surface-container-lowest border border-outline-variant/60 rounded-xl p-3 mt-2">
      <p className="text-body-sm font-semibold mb-1">
        Despachar con tu propio repartidor
      </p>
      <p className="text-label-md text-on-surface-variant mb-3">
        El pedido deja de estar disponible para los riders de Piki. El envío que
        cobrás en la puerta es de Piki, y nosotros te reembolsamos lo que te
        cobre tu repartidor.
      </p>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 mb-2">
        <Input
          type="text"
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="Nombre (opcional)"
          className="mt-0"
        />
        <Input
          type="tel"
          value={phone}
          onChange={(e) => setPhone(e.target.value)}
          placeholder="Teléfono (opcional)"
          className="mt-0"
        />
      </div>
      <div className="mb-3">
        <Input
          label="¿Cuánto te cobra tu repartidor?"
          hint={
            cost.trim()
              ? "Te lo descontamos de tu saldo con Piki."
              : "Si lo dejás vacío contamos $0 y el envío que cobraste te queda como deuda con Piki."
          }
          type="number"
          inputMode="numeric"
          min={0}
          value={cost}
          onChange={(e) => setCost(e.target.value)}
          placeholder="Ej: 3500"
        />
      </div>
      <div className="flex gap-2 justify-end">
        <Button
          type="button"
          variant="secondary"
          onClick={() => setForm(false)}
          disabled={pending}
        >
          Cancelar
        </Button>
        <Button
          type="button"
          loading={pending}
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
        >
          Confirmar
        </Button>
      </div>
    </div>
  );
}
