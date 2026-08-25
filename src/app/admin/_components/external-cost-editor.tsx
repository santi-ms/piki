"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Bike } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { formatARS } from "@/lib/utils";
import { updateExternalRiderCostAction } from "../actions";

/**
 * Cuánto le cobró el repartidor propio del comercio.
 *
 * El dato se pedía sólo al despachar, y ahí muchas veces todavía no se sabe:
 * el repartidor cobra al volver, o cobra distinto de lo que había dicho. Como
 * es el número con el que Piki calcula el reintegro, quedaba mal liquidado
 * sin forma de corregirlo. Por eso esta tarjeta sigue disponible después de
 * despachar y también con el pedido ya entregado.
 */
export function ExternalCostEditor({
  slug,
  orderId,
  cost,
  riderName,
}: {
  slug: string;
  orderId: string;
  cost: number | null;
  riderName: string | null;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [editing, setEditing] = useState(false);
  const [value, setValue] = useState(cost != null ? String(cost) : "");

  const save = () => {
    const n = Number(value);
    if (!Number.isFinite(n) || n < 0) {
      toast.error("Poné un monto válido.");
      return;
    }
    startTransition(async () => {
      const r = await updateExternalRiderCostAction(slug, orderId, n);
      if ("error" in r) {
        toast.error(r.error);
        return;
      }
      toast.success("Actualizamos lo que te reintegramos");
      setEditing(false);
      router.refresh();
    });
  };

  return (
    <section className="bg-surface-container-lowest border border-outline-variant/60 rounded-2xl p-5 shadow-card mb-4">
      <h2 className="text-body-md font-bold flex items-center gap-2 mb-1">
        <Bike className="size-4 text-tertiary" />
        Lo que te cobra tu repartidor
        {riderName ? ` · ${riderName}` : ""}
      </h2>

      {editing ? (
        <>
          <p className="text-body-sm text-on-surface-variant mb-3">
            Es lo que te reintegramos por esta entrega. Si le pagaste otra cosa,
            corregilo acá y tu saldo se ajusta solo.
          </p>
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex-1 min-w-[8rem]">
              <Input
                type="number"
                inputMode="numeric"
                min={0}
                autoFocus
                value={value}
                onChange={(e) => setValue(e.target.value)}
                placeholder="Ej: 3500"
                className="mt-0"
              />
            </div>
            <Button type="button" onClick={save} loading={pending}>
              Guardar
            </Button>
            <Button
              type="button"
              variant="secondary"
              onClick={() => {
                setEditing(false);
                setValue(cost != null ? String(cost) : "");
              }}
              disabled={pending}
            >
              Cancelar
            </Button>
          </div>
        </>
      ) : (
        <div className="flex items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="text-headline-md font-bold text-on-surface">
              {cost != null ? formatARS(cost) : "Sin cargar"}
            </p>
            <p className="text-body-sm text-on-surface-variant">
              {cost != null
                ? "Te lo reintegramos en tu saldo con Piki."
                : "Sin este dato contamos $0 y el envío que cobraste te queda como deuda con Piki."}
            </p>
          </div>
          <Button
            type="button"
            variant="secondary"
            onClick={() => setEditing(true)}
            // El fondo va explícito: secondary es surface-container-lowest, o
            // sea el mismo blanco de la tarjeta que lo contiene, y este botón
            // es la única puerta para cargar el costo del repartidor — el
            // número con el que se liquida el saldo del comercio. Blanco sobre
            // blanco no es el lugar para esconderlo.
            className="shrink-0 bg-surface-container-high"
          >
            {cost != null ? "Corregir" : "Cargar"}
          </Button>
        </div>
      )}
    </section>
  );
}
