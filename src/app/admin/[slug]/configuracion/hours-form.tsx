"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Plus, X } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { updateBusinessHoursAction, type HourRow } from "./actions";

const DAY_NAMES: Record<number, string> = {
  1: "Lunes",
  2: "Martes",
  3: "Miércoles",
  4: "Jueves",
  5: "Viernes",
  6: "Sábado",
  0: "Domingo",
};
const DAY_ORDER = [1, 2, 3, 4, 5, 6, 0];

function trimSeconds(t: string | null | undefined): string {
  if (!t) return "";
  // Stored as 'HH:MM:SS' — the <input type=time> only wants 'HH:MM'.
  return t.length > 5 ? t.slice(0, 5) : t;
}

// Estado por día en el form: hasta dos franjas (mañana + noche con siesta).
type DayForm = {
  day_of_week: number;
  is_closed: boolean;
  o1: string;
  c1: string;
  hasSecond: boolean;
  o2: string;
  c2: string;
};

export function HoursForm({
  slug,
  businessId,
  initial,
}: {
  slug: string;
  businessId: string;
  initial: Array<{
    day_of_week: number;
    opens_at: string | null;
    closes_at: string | null;
    is_closed: boolean;
  }>;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  const [days, setDays] = useState<DayForm[]>(() =>
    DAY_ORDER.map((d) => {
      const dayRows = initial.filter((r) => r.day_of_week === d);
      const windows = dayRows
        .filter((r) => !r.is_closed)
        .map((r) => ({
          o: trimSeconds(r.opens_at) || "09:00",
          c: trimSeconds(r.closes_at) || "23:00",
        }))
        .sort((a, b) => a.o.localeCompare(b.o));
      // Día con filas pero sin ninguna franja abierta = cerrado.
      const isClosed = dayRows.length > 0 && windows.length === 0;
      return {
        day_of_week: d,
        is_closed: isClosed,
        o1: windows[0]?.o ?? "09:00",
        c1: windows[0]?.c ?? "23:00",
        hasSecond: windows.length >= 2,
        o2: windows[1]?.o ?? "19:00",
        c2: windows[1]?.c ?? "23:00",
      };
    }),
  );

  const update = (idx: number, patch: Partial<DayForm>) => {
    setDays((cur) => cur.map((d, i) => (i === idx ? { ...d, ...patch } : d)));
  };

  const copyToAll = (idx: number) => {
    const src = days[idx];
    setDays((cur) =>
      cur.map((d) => ({
        ...d,
        is_closed: src.is_closed,
        o1: src.o1,
        c1: src.c1,
        hasSecond: src.hasSecond,
        o2: src.o2,
        c2: src.c2,
      })),
    );
  };

  const submit = () => {
    // Aplano a filas planas (una por franja); días cerrados = fila marcador.
    const rows: HourRow[] = [];
    for (const d of days) {
      if (d.is_closed) {
        rows.push({
          day_of_week: d.day_of_week,
          is_closed: true,
          opens_at: d.o1 || "09:00",
          closes_at: d.c1 || "23:00",
        });
      } else {
        rows.push({
          day_of_week: d.day_of_week,
          is_closed: false,
          opens_at: d.o1,
          closes_at: d.c1,
        });
        if (d.hasSecond) {
          rows.push({
            day_of_week: d.day_of_week,
            is_closed: false,
            opens_at: d.o2,
            closes_at: d.c2,
          });
        }
      }
    }
    startTransition(async () => {
      const r = await updateBusinessHoursAction(slug, businessId, rows);
      if ("error" in r) toast.error(r.error);
      else {
        toast.success("Horarios guardados");
        router.refresh();
      }
    });
  };

  return (
    <div className="bg-surface-container-lowest rounded-2xl p-5 shadow-card">
      <div className="mb-3">
        <h2 className="text-headline-md font-bold">Horarios de atención</h2>
        <p className="text-body-sm text-on-surface-variant">
          Cuándo abre tu comercio. El sistema lo abre y cierra solo según esto.
          ¿Cerrás al mediodía? Agregá una segunda franja (ej. 10:30–13:00 y
          19:00–23:59). El toggle &ldquo;Abierto / Cerrado&rdquo; del panel sirve
          para cerrar antes de tiempo un día puntual.
        </p>
      </div>

      <div className="divide-y divide-outline-variant/30">
        {days.map((d, idx) => (
          <div key={d.day_of_week} className="py-3">
            <div className="flex items-center justify-between gap-2 mb-2">
              <span className="text-body-md font-semibold">
                {DAY_NAMES[d.day_of_week]}
              </span>
              <div className="flex items-center gap-3">
                <label className="flex items-center gap-1.5 min-h-11 px-2 -mx-2 rounded-lg text-label-md cursor-pointer">
                  <input
                    type="checkbox"
                    checked={d.is_closed}
                    onChange={(e) => update(idx, { is_closed: e.target.checked })}
                    aria-label={`${DAY_NAMES[d.day_of_week]} cerrado`}
                    className="accent-primary size-4"
                  />
                  Cerrado
                </label>
                <button
                  type="button"
                  onClick={() => copyToAll(idx)}
                  className="min-h-11 px-2 text-label-md font-semibold text-primary hover:underline"
                  title="Aplicar este día a todos"
                >
                  Copiar a todos
                </button>
              </div>
            </div>

            {!d.is_closed && (
              <div className="space-y-2">
                <div className="flex items-center gap-2 flex-wrap">
                  <TimeInput
                    value={d.o1}
                    onChange={(v) => update(idx, { o1: v })}
                    label={`${DAY_NAMES[d.day_of_week]} abre`}
                  />
                  <span className="text-on-surface-variant" aria-hidden>→</span>
                  <TimeInput
                    value={d.c1}
                    onChange={(v) => update(idx, { c1: v })}
                    label={`${DAY_NAMES[d.day_of_week]} cierra`}
                  />
                  {!d.hasSecond && (
                    <button
                      type="button"
                      onClick={() => update(idx, { hasSecond: true })}
                      className="ml-1 inline-flex items-center gap-1 min-h-11 px-2 text-label-md font-semibold text-primary"
                    >
                      <Plus className="size-3.5" /> Agregar franja
                    </button>
                  )}
                </div>
                {d.hasSecond && (
                  <div className="flex items-center gap-2 flex-wrap">
                    <TimeInput
                      value={d.o2}
                      onChange={(v) => update(idx, { o2: v })}
                      label={`${DAY_NAMES[d.day_of_week]} abre de nuevo`}
                    />
                    <span className="text-on-surface-variant" aria-hidden>→</span>
                    <TimeInput
                      value={d.c2}
                      onChange={(v) => update(idx, { c2: v })}
                      label={`${DAY_NAMES[d.day_of_week]} cierra de nuevo`}
                    />
                    <button
                      type="button"
                      onClick={() => update(idx, { hasSecond: false })}
                      aria-label="Quitar franja"
                      className="ml-1 inline-flex items-center gap-1 min-h-11 px-2 text-label-md font-semibold text-error"
                    >
                      <X className="size-3.5" /> Quitar
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>
        ))}
      </div>

      <Button
        type="button"
        size="lg"
        block
        loading={pending}
        onClick={submit}
        // `flex` pisa el inline-flex del componente: como inline-level, el
        // botón arrastra el hueco del descendente de su renglón y deja unos
        // píxeles muertos abajo. Mismo parche que en settings-form.
        className="mt-4 flex"
      >
        Guardar horarios
      </Button>
    </div>
  );
}

function TimeInput({
  value,
  onChange,
  label,
}: {
  value: string;
  onChange: (v: string) => void;
  /** "Lunes abre", "Lunes cierra". Sin esto un lector de pantalla lee
   *  catorce campos llamados "hora" y no hay forma de saber cuál es cuál. */
  label: string;
}) {
  return (
    <input
      type="time"
      value={value}
      aria-label={label}
      onChange={(e) => onChange(e.target.value)}
      // min-h-11: eran 28px de alto, y son catorce por semana.
      className="min-h-11 bg-surface-container-low border border-outline-variant/60 focus:border-primary focus:outline-none rounded-lg px-3 text-body-sm"
    />
  );
}
