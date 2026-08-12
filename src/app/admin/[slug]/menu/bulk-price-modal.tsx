"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Loader2, X } from "@/components/icons";
import { formatARS } from "@/lib/utils";
import { useModal } from "@/lib/use-modal";
import { bulkPriceUpdateAction } from "./actions";

type Categoria = { id: string; name: string };
type Producto = { id: string; name: string; price: number; product_category_id: string | null };

const REDONDEOS = [
  { valor: 1, label: "Sin redondear" },
  { valor: 10, label: "A $10" },
  { valor: 50, label: "A $50" },
  { valor: 100, label: "A $100" },
];

// Espeja lo que hace business_bulk_update_prices en la base (migración 124).
// Está duplicado a propósito: la vista previa tiene que poder calcularse sin
// tocar la base, y si acá diera distinto que allá el comercio aprobaría una
// lista y se le aplicaría otra. Si cambia una, cambia la otra.
export function precioNuevo(precio: number, percent: number, roundTo: number): number {
  const crudo = precio * (1 + percent / 100);
  if (crudo >= roundTo * 2) return Math.round(crudo / roundTo) * roundTo;
  return Math.max(1, Math.round(crudo));
}

// Envoltorio que no monta nada mientras está cerrado, igual que MenuScanModal:
// useModal bloquea el scroll del fondo apenas se monta, así que si los hooks
// corrieran con el modal cerrado la página quedaría trabada sin que se vea nada.
export function BulkPriceModal({
  open,
  ...props
}: {
  slug: string;
  businessId: string;
  open: boolean;
  onClose: () => void;
  categorias: Categoria[];
  productos: Producto[];
}) {
  if (!open) return null;
  return <BulkPriceContent {...props} />;
}

function BulkPriceContent({
  slug,
  businessId,
  onClose,
  categorias,
  productos,
}: {
  slug: string;
  businessId: string;
  onClose: () => void;
  categorias: Categoria[];
  productos: Producto[];
}) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [percent, setPercent] = useState("");
  const [categoryId, setCategoryId] = useState<string>("");
  const [roundTo, setRoundTo] = useState(10);
  const dialogRef = useModal(onClose);

  const pct = Number(percent.replace(",", "."));
  const pctValido = Number.isFinite(pct) && pct !== 0 && pct >= -90 && pct <= 200;

  const alcanzados = useMemo(
    () =>
      categoryId
        ? productos.filter((p) => p.product_category_id === categoryId)
        : productos,
    [productos, categoryId],
  );

  const preview = useMemo(() => {
    if (!pctValido) return [];
    return alcanzados
      .slice()
      .sort((a, b) => a.price - b.price)
      .map((p) => ({ ...p, nuevo: precioNuevo(p.price, pct, roundTo) }));
  }, [alcanzados, pct, roundTo, pctValido]);

  // Se muestran los más baratos y los más caros, que son donde el redondeo
  // hace cosas raras. El del medio se comporta como uno espera.
  const muestra = useMemo(() => {
    if (preview.length <= 6) return preview;
    return [...preview.slice(0, 3), ...preview.slice(-3)];
  }, [preview]);

  const aplicar = () => {
    start(async () => {
      const r = await bulkPriceUpdateAction(slug, businessId, {
        categoryId: categoryId || null,
        percent: pct,
        roundTo,
      });
      if ("error" in r) {
        toast.error(r.error);
        return;
      }
      toast.success(
        r.updated === 1
          ? "1 precio actualizado"
          : `${r.updated} precios actualizados`,
      );
      setPercent("");
      onClose();
      router.refresh();
    });
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/50 flex items-end sm:items-center justify-center p-0 sm:p-4">
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-label="Cambiar precios en bloque"
        className="bg-surface-container-lowest w-full sm:max-w-lg rounded-t-3xl sm:rounded-3xl p-5 max-h-[92dvh] overflow-y-auto"
      >
        <div className="flex items-start justify-between mb-4 gap-3">
          <div>
            <h2 className="text-headline-md font-black text-on-surface">
              Cambiar precios
            </h2>
            <p className="text-body-sm text-on-surface-variant">
              Aplicá un porcentaje a todo el menú o a una categoría.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar"
            className="shrink-0 size-9 rounded-full hover:bg-surface-container flex items-center justify-center"
          >
            <X className="size-5" />
          </button>
        </div>

        <label className="block mb-3">
          <span className="text-label-md text-on-surface-variant">Porcentaje</span>
          <div className="mt-1 flex items-center gap-2">
            <input
              type="text"
              inputMode="decimal"
              value={percent}
              onChange={(e) => setPercent(e.target.value)}
              placeholder="8"
              className="w-28 bg-surface-container-low border border-outline-variant/60 focus:border-primary focus:outline-none rounded-xl px-3 py-2.5 text-body-lg font-bold"
            />
            <span className="text-body-lg font-bold text-on-surface-variant">%</span>
            <span className="text-body-sm text-on-surface-variant">
              Para bajar, poné un número negativo.
            </span>
          </div>
        </label>

        <label className="block mb-3">
          <span className="text-label-md text-on-surface-variant">Aplicar a</span>
          <select
            value={categoryId}
            onChange={(e) => setCategoryId(e.target.value)}
            className="mt-1 w-full bg-surface-container-low border border-outline-variant/60 focus:border-primary focus:outline-none rounded-xl px-3 py-2.5 text-body-md"
          >
            <option value="">Todo el menú ({productos.length})</option>
            {categorias.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name} (
                {productos.filter((p) => p.product_category_id === c.id).length})
              </option>
            ))}
          </select>
        </label>

        <div className="mb-4">
          <span className="text-label-md text-on-surface-variant">Redondear</span>
          <div className="mt-1 flex flex-wrap gap-2">
            {REDONDEOS.map((r) => (
              <button
                key={r.valor}
                type="button"
                onClick={() => setRoundTo(r.valor)}
                className={
                  "px-3 py-1.5 rounded-full text-label-md font-semibold border " +
                  (roundTo === r.valor
                    ? "bg-primary text-on-primary border-primary"
                    : "border-outline-variant/60 text-on-surface-variant hover:bg-surface-container")
                }
              >
                {r.label}
              </button>
            ))}
          </div>
          <p className="text-label-md text-on-surface-variant mt-1.5">
            Los productos que valgan menos del doble del redondeo no se redondean,
            para que el ajuste no les cambie el precio de más.
          </p>
        </div>

        {pctValido && alcanzados.length > 0 && (
          <div className="bg-surface-container rounded-2xl p-4 mb-4">
            <p className="text-body-sm font-bold text-on-surface mb-2">
              {alcanzados.length === 1
                ? "1 producto va a cambiar"
                : `${alcanzados.length} productos van a cambiar`}
            </p>
            <ul className="space-y-1">
              {muestra.map((p) => (
                <li
                  key={p.id}
                  className="flex items-center justify-between gap-3 text-body-sm"
                >
                  <span className="truncate text-on-surface-variant">{p.name}</span>
                  <span className="shrink-0 tabular-nums">
                    <span className="text-on-surface-variant line-through">
                      {formatARS(p.price)}
                    </span>{" "}
                    <span className="font-bold text-on-surface">
                      {formatARS(p.nuevo)}
                    </span>
                  </span>
                </li>
              ))}
            </ul>
            {preview.length > muestra.length && (
              <p className="text-label-md text-on-surface-variant mt-2">
                Y {preview.length - muestra.length} más.
              </p>
            )}
          </div>
        )}

        <p className="text-label-md text-on-surface-variant mb-4">
          Esto cambia los precios de una y no se puede deshacer con un botón.
          Revisá la lista de arriba antes de aplicar.
        </p>

        <div className="flex justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            disabled={pending}
            className="px-4 py-2.5 rounded-full text-body-sm font-semibold text-on-surface-variant hover:bg-surface-container disabled:opacity-60"
          >
            Cancelar
          </button>
          <button
            type="button"
            onClick={aplicar}
            disabled={pending || !pctValido || alcanzados.length === 0}
            className="px-5 py-2.5 rounded-full text-body-sm font-bold bg-primary text-on-primary disabled:opacity-60 flex items-center gap-2"
          >
            {pending && <Loader2 className="size-4 animate-spin" />}
            Aplicar
          </button>
        </div>
      </div>
    </div>
  );
}
