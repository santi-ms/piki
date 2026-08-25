"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Bike, Loader2 } from "@/components/icons";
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
            <input
              type="number"
              inputMode="numeric"
              min={0}
              autoFocus
              value={value}
              onChange={(e) => setValue(e.target.value)}
              placeholder="Ej: 3500"
              className="flex-1 min-w-[8rem] bg-surface-container-low border border-outline-variant/60 focus:border-primary focus:outline-none rounded-xl px-3 py-2 text-body-md"
            />
            <button
              type="button"
              onClick={save}
              disabled={pending}
              className="bg-primary text-on-primary font-bold px-4 py-2 rounded-full text-body-sm flex items-center gap-2 disabled:opacity-60"
            >
              {pending && <Loader2 className="size-4 animate-spin" />}
              Guardar
            </button>
            <button
              type="button"
              onClick={() => {
                setEditing(false);
                setValue(cost != null ? String(cost) : "");
              }}
              disabled={pending}
              className="bg-surface-container text-on-surface-variant font-semibold px-4 py-2 rounded-full text-body-sm disabled:opacity-60"
            >
              Cancelar
            </button>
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
          <button
            type="button"
            onClick={() => setEditing(true)}
            className="shrink-0 bg-surface-container-high text-on-surface font-semibold px-4 py-2 rounded-full text-body-sm"
          >
            {cost != null ? "Corregir" : "Cargar"}
          </button>
        </div>
      )}
    </section>
  );
}
