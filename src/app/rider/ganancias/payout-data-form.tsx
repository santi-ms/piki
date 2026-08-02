"use client";

import { useState } from "react";
import { toast } from "sonner";
import { saveRiderPayoutDataAction } from "../actions";

// Dónde cobra el repartidor. Vive en Ganancias, al lado de las transferencias
// que se le hicieron, que es donde mira cuando le falta plata.
//
// Arranca abierto si todavía no cargó el alias: sin ese dato no se le puede
// transferir el envío de los pedidos de Mercado Pago, así que no es un ajuste
// opcional escondido detrás de un botón.
export function PayoutDataForm({
  initialAlias,
  initialCbu,
  initialHolder,
}: {
  initialAlias: string | null;
  initialCbu: string | null;
  initialHolder: string | null;
}) {
  const [alias, setAlias] = useState(initialAlias ?? "");
  const [cbu, setCbu] = useState(initialCbu ?? "");
  const [holder, setHolder] = useState(initialHolder ?? "");
  const [open, setOpen] = useState(!initialAlias);
  const [saving, setSaving] = useState(false);

  const save = async () => {
    setSaving(true);
    const r = await saveRiderPayoutDataAction({ alias, cbu, holder });
    setSaving(false);
    if ("error" in r && r.error) {
      toast.error(r.error);
      return;
    }
    toast.success("Listo, guardamos tus datos.");
    setOpen(false);
  };

  return (
    <section className="bg-surface-container-lowest rounded-2xl p-5 shadow-card mb-6">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className="text-headline-md font-semibold">Dónde te pagamos</h2>
          {initialAlias && !open ? (
            <p className="text-body-sm text-on-surface-variant mt-1 truncate">
              Alias <span className="font-semibold">{initialAlias}</span>
            </p>
          ) : (
            <p className="text-body-sm text-on-surface-variant mt-1">
              Cargá tu alias para que podamos transferirte los envíos de los
              pedidos con Mercado Pago.
            </p>
          )}
        </div>
        {initialAlias && (
          <button
            type="button"
            onClick={() => setOpen((v) => !v)}
            className="shrink-0 text-label-md font-semibold text-primary"
          >
            {open ? "Cancelar" : "Cambiar"}
          </button>
        )}
      </div>

      {open && (
        <div className="mt-4 space-y-3">
          <label className="block">
            <span className="text-label-md text-on-surface-variant">
              Alias<span className="text-error"> *</span>
            </span>
            <input
              type="text"
              value={alias}
              onChange={(e) => setAlias(e.target.value)}
              placeholder="mi.alias.mp"
              autoCapitalize="none"
              className="mt-1 w-full bg-surface-container-low border border-outline-variant/60 focus:border-primary focus:outline-none rounded-xl px-3 py-2.5 text-body-md"
            />
          </label>

          <label className="block">
            <span className="text-label-md text-on-surface-variant">
              CBU o CVU (opcional)
            </span>
            <input
              type="text"
              inputMode="numeric"
              value={cbu}
              onChange={(e) => setCbu(e.target.value)}
              placeholder="22 números"
              className="mt-1 w-full bg-surface-container-low border border-outline-variant/60 focus:border-primary focus:outline-none rounded-xl px-3 py-2.5 text-body-md"
            />
          </label>

          <label className="block">
            <span className="text-label-md text-on-surface-variant">
              Titular de la cuenta (si no es tuya)
            </span>
            <input
              type="text"
              value={holder}
              onChange={(e) => setHolder(e.target.value)}
              placeholder="Nombre y apellido"
              className="mt-1 w-full bg-surface-container-low border border-outline-variant/60 focus:border-primary focus:outline-none rounded-xl px-3 py-2.5 text-body-md"
            />
          </label>

          <button
            type="button"
            onClick={save}
            disabled={saving || !alias.trim()}
            className="bg-primary text-on-primary font-bold px-5 min-h-[48px] rounded-full text-body-md w-full disabled:opacity-60"
          >
            {saving ? "Guardando…" : "Guardar"}
          </button>
        </div>
      )}
    </section>
  );
}
