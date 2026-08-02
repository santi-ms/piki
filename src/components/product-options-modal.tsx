"use client";

import { useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { useModal } from "@/lib/use-modal";
import { Plus, Minus, X, Check } from "@/components/icons";
import {
  useCart,
  type CartBusiness,
  type SelectedOption,
} from "@/lib/cart-store";
import type { MenuOptionGroup } from "@/lib/queries";
import { formatARS } from "@/lib/utils";

type ModalProduct = {
  id: string;
  name: string;
  price: number;
  image_url?: string | null;
};

// Texto de ayuda según el min/max del grupo ("Elegí 1", "Elegí hasta 3", …).
function groupHint(min: number, max: number): string {
  if (min === 0 && max === 1) return "Opcional";
  if (min === 0) return `Elegí hasta ${max}`;
  if (min === max) return min === 1 ? "Elegí 1" : `Elegí ${min}`;
  return `Elegí entre ${min} y ${max}`;
}

// Wrapper: solo monta el contenido cuando está abierto. Así el estado de la
// selección se inicializa fresco en cada apertura (sin useEffect) y se
// descarta al cerrar.
export function ProductOptionsModal({
  open,
  onClose,
  business,
  product,
  groups,
}: {
  open: boolean;
  onClose: () => void;
  business: CartBusiness;
  product: ModalProduct;
  groups: MenuOptionGroup[];
}) {
  // Montado en el <body> y no donde vive la tarjeta del producto.
  //
  // El overlay usa `fixed inset-0`, pero un `position: fixed` deja de medirse
  // contra la pantalla si CUALQUIER ancestro tiene transform: pasa a medirse
  // contra ese ancestro. La lista del menú está envuelta en `animate-fade-up`,
  // que termina en `transform: translateY(0)` y con `forwards` ese transform
  // queda aplicado para siempre. Resultado: el modal se dibujaba metido dentro
  // de la tarjeta, con el resto de la página encima y abajo (reporte del 02/08
  // al agregar una hamburguesa: quedaba intercalado con el menú).
  //
  // El portal lo saca de ese árbol, así que no hay ancestro con transform y el
  // fixed vuelve a ser la pantalla. No cambia nada del diseño ni del flujo.
  // El chequeo de `document` alcanza y no hace falta un estado de "montado":
  // `open` arranca siempre en false y sólo se prende cuando el cliente toca el
  // producto, que ya es en el navegador. Así no hay diferencia entre lo que
  // dibuja el servidor y el primer render del cliente.
  if (!open || typeof document === "undefined") return null;
  return createPortal(
    <ModalContent
      onClose={onClose}
      business={business}
      product={product}
      groups={groups}
    />,
    document.body,
  );
}

function ModalContent({
  onClose,
  business,
  product,
  groups,
}: {
  onClose: () => void;
  business: CartBusiness;
  product: ModalProduct;
  groups: MenuOptionGroup[];
}) {
  const add = useCart((s) => s.add);
  // selected: por cada grupo, los ids de opción elegidos. Preseleccionamos la
  // primera opción de los grupos obligatorios de una sola elección (ej:
  // "Tamaño" arranca en el primero) para que el precio tenga sentido de
  // entrada.
  const [selected, setSelected] = useState<Record<string, string[]>>(() => {
    const init: Record<string, string[]> = {};
    for (const g of groups) {
      init[g.id] =
        g.min_select >= 1 && g.max_select === 1 && g.options[0]
          ? [g.options[0].id]
          : [];
    }
    return init;
  });
  const [qty, setQty] = useState(1);

  // Elegir tamaño y tres gustos y perderlo todo por rozar el backdrop es la
  // forma más rápida de que alguien abandone el pedido. El fondo sólo cierra
  // si todavía no eligió nada; Escape y el botón de cerrar, siempre.
  const eligioAlgo =
    qty !== 1 || Object.values(selected).some((v) => v.length > 0);
  const cerrarDesdeElFondo = () => {
    if (eligioAlgo) return;
    onClose();
  };
  const panelRef = useModal(onClose);

  const toggle = (group: MenuOptionGroup, optionId: string) => {
    setSelected((prev) => {
      const cur = prev[group.id] ?? [];
      // Selección única (max 1): reemplaza. Si es opcional (min 0), volver a
      // tocar la misma la deselecciona.
      if (group.max_select === 1) {
        if (cur[0] === optionId && group.min_select === 0) {
          return { ...prev, [group.id]: [] };
        }
        return { ...prev, [group.id]: [optionId] };
      }
      // Selección múltiple: toggle, respetando el máximo.
      if (cur.includes(optionId)) {
        return { ...prev, [group.id]: cur.filter((id) => id !== optionId) };
      }
      if (cur.length >= group.max_select) return prev; // tope alcanzado
      return { ...prev, [group.id]: [...cur, optionId] };
    });
  };

  const selectedOptions: SelectedOption[] = useMemo(() => {
    const out: SelectedOption[] = [];
    for (const g of groups) {
      for (const oid of selected[g.id] ?? []) {
        const o = g.options.find((x) => x.id === oid);
        if (o) {
          out.push({
            option_id: o.id,
            name: o.name,
            group: g.name,
            price_delta: o.price_delta,
          });
        }
      }
    }
    return out;
  }, [groups, selected]);

  const unitPrice =
    product.price + selectedOptions.reduce((a, o) => a + o.price_delta, 0);

  // Falta cumplir el mínimo de algún grupo obligatorio.
  const missing = groups.filter(
    (g) => (selected[g.id]?.length ?? 0) < g.min_select,
  );
  const canAdd = missing.length === 0;

  const confirm = () => {
    if (!canAdd) return;
    add(
      business,
      {
        productId: product.id,
        name: product.name,
        price: unitPrice,
        imageUrl: product.image_url,
        selectedOptions,
      },
      qty,
    );
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/50 backdrop-blur-sm"
      onClick={cerrarDesdeElFondo}
      role="dialog"
      aria-modal="true"
      aria-label={`Opciones de ${product.name}`}
    >
      <div
        ref={panelRef}
        tabIndex={-1}
        className="bg-surface-container-lowest w-full max-w-md rounded-t-3xl sm:rounded-3xl shadow-floating flex flex-col max-h-[88vh] animate-slide-up outline-none"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-3 px-5 pt-5 pb-3 border-b border-outline-variant/40">
          <div className="min-w-0">
            <h2 className="text-headline-md font-black text-on-surface leading-tight">
              {product.name}
            </h2>
            <p className="text-body-sm text-on-surface-variant mt-0.5">
              Desde {formatARS(product.price)}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar"
            className="shrink-0 size-9 rounded-full bg-surface-container flex items-center justify-center text-on-surface-variant"
          >
            <X className="size-5" />
          </button>
        </div>

        {/* Grupos */}
        <div className="flex-1 overflow-y-auto px-5 py-4 space-y-5">
          {groups.map((g) => {
            const cur = selected[g.id] ?? [];
            const incomplete = cur.length < g.min_select;
            return (
              <div key={g.id}>
                <div className="flex items-center justify-between gap-2 mb-2">
                  <h3 className="text-body-md font-bold text-on-surface">
                    {g.name}
                  </h3>
                  <span
                    className={`text-label-md font-semibold px-2 py-0.5 rounded-full ${
                      g.min_select >= 1
                        ? incomplete
                          ? "bg-error-container text-on-error-container"
                          : "bg-success-container text-on-success-container"
                        : "bg-surface-container text-on-surface-variant"
                    }`}
                  >
                    {groupHint(g.min_select, g.max_select)}
                  </span>
                </div>
                {g.options.length === 0 ? (
                  <p className="text-body-sm text-on-surface-variant">
                    Sin opciones disponibles por ahora.
                  </p>
                ) : (
                  <ul className="space-y-1.5">
                    {g.options.map((o) => {
                      const isSel = cur.includes(o.id);
                      const single = g.max_select === 1;
                      const atMax = cur.length >= g.max_select;
                      const disabled = !isSel && !single && atMax;
                      return (
                        <li key={o.id}>
                          <button
                            type="button"
                            disabled={disabled}
                            onClick={() => toggle(g, o.id)}
                            className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl border text-left transition-colors ${
                              isSel
                                ? "border-primary bg-primary/5"
                                : "border-outline-variant/60 bg-surface-container-low"
                            } ${disabled ? "opacity-40" : ""}`}
                          >
                            {/* Indicador (círculo=único, cuadrado=múltiple) */}
                            <span
                              className={`shrink-0 size-5 flex items-center justify-center border-2 ${
                                single ? "rounded-full" : "rounded-md"
                              } ${
                                isSel
                                  ? "border-primary bg-primary text-on-primary"
                                  : "border-outline-variant"
                              }`}
                            >
                              {isSel && <Check className="size-3.5" />}
                            </span>
                            <span className="flex-1 text-body-md text-on-surface">
                              {o.name}
                            </span>
                            {o.price_delta !== 0 && (
                              <span className="text-body-sm font-semibold text-on-surface-variant">
                                {o.price_delta > 0 ? "+" : "−"}
                                {formatARS(Math.abs(o.price_delta))}
                              </span>
                            )}
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </div>
            );
          })}
        </div>

        {/* Footer: cantidad + agregar */}
        <div className="px-5 pt-3 pb-[calc(env(safe-area-inset-bottom)+16px)] border-t border-outline-variant/40 flex items-center gap-3">
          <div className="flex items-center gap-1 bg-surface-container rounded-full p-0.5 shrink-0">
            <button
              type="button"
              onClick={() => setQty((q) => Math.max(1, q - 1))}
              aria-label="Quitar uno"
              className="size-10 rounded-full bg-surface-container-lowest text-primary flex items-center justify-center border border-outline-variant/60"
            >
              <Minus className="size-4" />
            </button>
            <span className="text-body-md font-black w-6 text-center text-on-surface">
              {qty}
            </span>
            <button
              type="button"
              onClick={() => setQty((q) => Math.min(99, q + 1))}
              aria-label="Agregar uno"
              className="size-10 rounded-full bg-primary text-on-primary flex items-center justify-center"
            >
              <Plus className="size-4" />
            </button>
          </div>
          <button
            type="button"
            onClick={confirm}
            disabled={!canAdd}
            className="flex-1 flex items-center justify-center gap-2 bg-primary text-on-primary rounded-full py-3.5 font-bold text-body-md shadow-floating disabled:opacity-50"
          >
            {canAdd ? (
              <>
                Agregar
                <span className="font-black">{formatARS(unitPrice * qty)}</span>
              </>
            ) : (
              `Elegí ${missing[0].name.toLowerCase()}`
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
