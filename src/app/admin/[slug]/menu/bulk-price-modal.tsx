"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Modal } from "@/components/ui/modal";
import { formatARS } from "@/lib/utils";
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

// Envoltorio que no monta nada mientras está cerrado, igual que MenuScanModal.
// El scroll y el foco ahora los maneja <Modal>; lo que sostiene el envoltorio
// es el estado: el porcentaje y la categoría se van con el desmontaje, así que
// abrir de nuevo arranca en blanco y nadie aplica sin querer el aumento que
// tipeó hace media hora.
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
    <Modal
      open
      onClose={onClose}
      title="Cambiar precios"
      subtitle="Aplicá un porcentaje a todo el menú o a una categoría."
      size="md"
      // Rozar el fondo nunca cerró este modal y sigue sin cerrarlo: perder el
      // porcentaje y la categoría después de haber revisado la lista de precios
      // obliga a empezar todo de nuevo. El arrastre se apaga por lo mismo: es
      // la otra puerta al mismo accidente, y en celular el título es
      // justamente donde va el dedo para scrollear la lista.
      closeOnBackdrop={false}
      closeOnDrag={false}
      footer={
        <div className="flex justify-end gap-2">
          <Button
            type="button"
            variant="ghost"
            onClick={onClose}
            disabled={pending}
            className="hover:bg-surface-container"
          >
            Cancelar
          </Button>
          <Button
            type="button"
            onClick={aplicar}
            disabled={!pctValido || alcanzados.length === 0}
            loading={pending}
          >
            Aplicar
          </Button>
        </div>
      }
    >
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
          className="mt-1 w-full min-h-11 bg-surface-container-low rounded-xl px-3 py-2.5 text-body-md border border-outline-variant/60 focus:outline-none focus:border-primary focus-visible:ring-2 focus-visible:ring-primary/40"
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

      {/* Sin mb: los botones ya no van acá abajo sino en el footer del modal,
          que trae su propia línea y su propio aire. */}
      <p className="text-label-md text-on-surface-variant">
        Esto cambia los precios de una y no se puede deshacer con un botón.
        Revisá la lista de arriba antes de aplicar.
      </p>
    </Modal>
  );
}
