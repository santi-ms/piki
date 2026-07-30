"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { extendBusinessBonusAction } from "../../actions";
import { Loader2 } from "@/components/icons";

function toInputDate(iso: string | null): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

export function BonusForm({
  businessId,
  currentUntil,
}: {
  businessId: string;
  currentUntil: string | null;
}) {
  const router = useRouter();
  const [value, setValue] = useState(toInputDate(currentUntil));
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [ok, setOk] = useState(false);

  function submit(newIso: string | null) {
    setError(null);
    setOk(false);
    start(async () => {
      const r = await extendBusinessBonusAction(businessId, newIso);
      if ("error" in r && r.error) {
        setError(r.error);
      } else {
        setOk(true);
        router.refresh();
      }
    });
  }

  function onSave(e: React.FormEvent) {
    e.preventDefault();
    if (!value) {
      setError("Elegí una fecha o usá el botón para quitar la bonificación.");
      return;
    }
    const iso = new Date(`${value}T23:59:59`).toISOString();
    submit(iso);
  }

  // Los presets EXTIENDEN desde el vencimiento actual, no desde hoy.
  //
  // Antes partían de `new Date()`, así que "+1 mes" sobre un comercio con la
  // bonificación vigente hasta dentro de tres meses se la RECORTABA dos. Con los
  // vencimientos de hoy, apretar "+1 mes" le acortaba la bonificación a 18 de
  // los 22 comercios, y al peor le sacaba 59 días — o sea que pasaba a la tarifa
  // estándar dos meses antes de lo pactado, desde un botón que dice "extender".
  //
  // Si la bonificación ya venció (o no tenía), extender desde una fecha pasada
  // daría un plazo que ya arranca corrido: en ese caso sí se cuenta desde hoy.
  function preset(months: number) {
    const ahora = new Date();
    const actual = value ? new Date(`${value}T23:59:59`) : null;
    const base =
      actual && !Number.isNaN(actual.getTime()) && actual > ahora
        ? actual
        : ahora;
    const d = new Date(base);
    d.setMonth(d.getMonth() + months);
    setValue(toInputDate(d.toISOString()));
  }

  return (
    <form onSubmit={onSave} className="space-y-3">
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => preset(1)}
          className="px-3 py-1.5 rounded-full text-label-md font-semibold bg-surface-container hover:bg-surface-container-high"
        >
          +1 mes
        </button>
        <button
          type="button"
          onClick={() => preset(3)}
          className="px-3 py-1.5 rounded-full text-label-md font-semibold bg-surface-container hover:bg-surface-container-high"
        >
          +3 meses
        </button>
        <button
          type="button"
          onClick={() => preset(6)}
          className="px-3 py-1.5 rounded-full text-label-md font-semibold bg-surface-container hover:bg-surface-container-high"
        >
          +6 meses
        </button>
      </div>

      <div>
        <label className="block text-label-md text-on-surface-variant mb-1">
          Bonificación válida hasta
        </label>
        <input
          type="date"
          value={value}
          onChange={(e) => setValue(e.target.value)}
          className="w-full rounded-xl border border-outline-variant/60 bg-surface-container-lowest px-3 py-2 text-body-md"
        />
      </div>

      {error && <p className="text-body-sm text-error">{error}</p>}
      {ok && (
        <p className="text-body-sm text-primary">Bonificación actualizada.</p>
      )}

      <div className="flex flex-wrap gap-2">
        <button
          type="submit"
          disabled={pending}
          className="px-4 py-2 rounded-full text-label-md font-bold bg-primary text-on-primary inline-flex items-center gap-1 hover:opacity-95 disabled:opacity-60"
        >
          {pending && <Loader2 className="size-3.5 animate-spin" />}
          Guardar
        </button>
        <button
          type="button"
          disabled={pending}
          onClick={() => {
            if (
              confirm(
                "¿Quitar la bonificación? El comercio pasará a la tarifa estándar inmediatamente.",
              )
            ) {
              setValue("");
              submit(null);
            }
          }}
          className="px-4 py-2 rounded-full text-label-md font-semibold border border-outline-variant/60 text-on-surface-variant hover:bg-surface-container disabled:opacity-60"
        >
          Quitar bonificación
        </button>
      </div>
    </form>
  );
}
