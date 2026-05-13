"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Loader2 } from "@/components/icons";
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

  const byDay = new Map(initial.map((r) => [r.day_of_week, r]));
  const [rows, setRows] = useState<HourRow[]>(() =>
    DAY_ORDER.map((d) => {
      const existing = byDay.get(d);
      return {
        day_of_week: d,
        is_closed: existing?.is_closed ?? false,
        opens_at: trimSeconds(existing?.opens_at) || "09:00",
        closes_at: trimSeconds(existing?.closes_at) || "23:00",
      };
    }),
  );

  const update = (idx: number, patch: Partial<HourRow>) => {
    setRows((cur) =>
      cur.map((r, i) => (i === idx ? { ...r, ...patch } : r)),
    );
  };

  const copyToAll = (idx: number) => {
    const src = rows[idx];
    setRows((cur) =>
      cur.map((r) => ({
        ...r,
        is_closed: src.is_closed,
        opens_at: src.opens_at,
        closes_at: src.closes_at,
      })),
    );
  };

  const submit = () => {
    startTransition(async () => {
      const r = await updateBusinessHoursAction(slug, businessId, rows);
      if ("error" in r) {
        toast.error(r.error);
      } else {
        toast.success("Horarios guardados");
        router.refresh();
      }
    });
  };

  return (
    <div className="bg-surface-container-lowest rounded-2xl p-5 shadow-card">
      <div className="flex items-center justify-between mb-3">
        <div>
          <h2 className="text-headline-md font-bold">Horarios de atención</h2>
          <p className="text-body-sm text-on-surface-variant">
            Cuándo está abierto tu comercio. Sirve de referencia para los
            clientes; el toggle &ldquo;Abierto / Cerrado&rdquo; del panel
            sigue mandando para cortar pedidos al toque.
          </p>
        </div>
      </div>

      <div className="space-y-2">
        {rows.map((r, idx) => (
          <div
            key={r.day_of_week}
            className="grid grid-cols-[6.5rem_auto_1fr_auto] sm:grid-cols-[7rem_auto_1fr_auto] items-center gap-2 py-2 border-b border-outline-variant/30 last:border-b-0"
          >
            <span className="text-body-md font-semibold">
              {DAY_NAMES[r.day_of_week]}
            </span>
            <label className="flex items-center gap-1 text-label-md">
              <input
                type="checkbox"
                checked={r.is_closed}
                onChange={(e) =>
                  update(idx, { is_closed: e.target.checked })
                }
                className="accent-primary"
              />
              Cerrado
            </label>
            <div className="flex items-center gap-2">
              <input
                type="time"
                value={r.opens_at}
                disabled={r.is_closed}
                onChange={(e) => update(idx, { opens_at: e.target.value })}
                className="bg-surface-container-low border border-outline-variant/60 focus:border-primary focus:outline-none rounded-lg px-2 py-1 text-body-sm disabled:opacity-50"
              />
              <span className="text-on-surface-variant">→</span>
              <input
                type="time"
                value={r.closes_at}
                disabled={r.is_closed}
                onChange={(e) => update(idx, { closes_at: e.target.value })}
                className="bg-surface-container-low border border-outline-variant/60 focus:border-primary focus:outline-none rounded-lg px-2 py-1 text-body-sm disabled:opacity-50"
              />
            </div>
            <button
              type="button"
              onClick={() => copyToAll(idx)}
              className="text-label-md font-semibold text-primary hover:underline"
              title="Aplicar este horario a todos los días"
            >
              Copiar a todos
            </button>
          </div>
        ))}
      </div>

      <button
        type="button"
        disabled={pending}
        onClick={submit}
        className="mt-4 w-full bg-primary text-on-primary font-bold py-3 rounded-full flex items-center justify-center gap-2 disabled:opacity-60"
      >
        {pending && <Loader2 className="size-4 animate-spin" />}
        Guardar horarios
      </button>
    </div>
  );
}
