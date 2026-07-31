"use client";

import { useTransition } from "react";
import { toast } from "sonner";
import { MapPin, Star, Trash2, AlertCircle } from "@/components/icons";
import { EmptyState } from "@/components/empty-state";
import {
  deleteAddressAction,
  setDefaultAddressAction,
} from "./actions";

type Address = {
  id: string;
  label: string;
  street: string;
  number: string | null;
  apartment: string | null;
  neighborhood: string | null;
  reference: string | null;
  is_default: boolean;
  at_center?: boolean;
};

export function AddressList({ addresses }: { addresses: Address[] }) {
  const [pending, start] = useTransition();

  if (addresses.length === 0) {
    return (
      <EmptyState
        icon={<MapPin className="size-9" />}
        title="Todavía no tenés direcciones"
        description="Agregá tu primera dirección abajo para usarla al hacer un pedido."
      />
    );
  }

  return (
    <ul className="space-y-3">
      {addresses.map((a) => (
        <li
          key={a.id}
          className="bg-surface-container-lowest rounded-2xl p-4 shadow-card"
        >
          <div className="flex items-start justify-between gap-3">
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2 mb-1">
                <p className="text-body-md font-semibold">{a.label}</p>
                {a.is_default && (
                  <span className="text-label-md font-bold px-2 py-0.5 rounded-full bg-primary text-on-primary">
                    Predet.
                  </span>
                )}
              </div>
              <p className="text-body-sm text-on-surface">
                {a.street} {a.number ?? ""}
                {a.apartment ? `, dpto ${a.apartment}` : ""}
              </p>
              {a.neighborhood && (
                <p className="text-label-md text-on-surface-variant">
                  {a.neighborhood}
                </p>
              )}
              {a.reference && (
                <p className="text-label-md text-on-surface-variant italic">
                  Ref: {a.reference}
                </p>
              )}
              {a.at_center && (
                <div className="mt-2 flex items-start gap-2 bg-error-container/60 rounded-lg px-3 py-2">
                  <AlertCircle className="size-4 text-on-error-container shrink-0 mt-0.5" />
                  {/* Antes decía "eliminala y agregala de nuevo", pero si esta
                      dirección se usó en algún pedido la base no deja borrarla:
                      les pedíamos justo lo único que no podían hacer. Agregar
                      una nueva funciona siempre. */}
                  <p className="text-label-md text-on-error-container">
                    Esta dirección no tiene la ubicación marcada en el mapa, así
                    que no vas a poder usarla para pedir. Agregá tu dirección de
                    nuevo marcando el punto en el mapa, y usá esa.
                  </p>
                </div>
              )}
            </div>
            <div className="flex flex-col items-end gap-1">
              {!a.is_default && (
                <button
                  type="button"
                  disabled={pending}
                  onClick={() =>
                    start(async () => {
                      const r = await setDefaultAddressAction(a.id);
                      if (r && "error" in r) toast.error(r.error);
                      else toast.success("Dirección predeterminada actualizada");
                    })
                  }
                  className="text-label-md text-primary font-semibold inline-flex items-center gap-1 hover:underline"
                >
                  <Star className="size-3.5" />
                  Predet.
                </button>
              )}
              <button
                type="button"
                disabled={pending}
                onClick={() => {
                  if (!confirm("¿Eliminar esta dirección?")) return;
                  start(async () => {
                    const r = await deleteAddressAction(a.id);
                    if (r && "error" in r) toast.error(r.error);
                    else toast.success("Dirección eliminada");
                  });
                }}
                className="text-label-md text-error font-semibold inline-flex items-center gap-1 hover:underline"
              >
                <Trash2 className="size-3.5" />
                Eliminar
              </button>
            </div>
          </div>
        </li>
      ))}
    </ul>
  );
}
