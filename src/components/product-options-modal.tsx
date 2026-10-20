"use client";

import Image from "next/image";
import { useMemo, useState } from "react";
import { Modal } from "@/components/ui/modal";
import { Plus, Minus, Check } from "@/components/icons";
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
  description?: string | null;
  image_url?: string | null;
  image_thumb_url?: string | null;
};

// Texto de ayuda según el min/max del grupo ("Elegí 1", "Elegí hasta 3", …).
function groupHint(min: number, max: number): string {
  if (min === 0 && max === 1) return "Opcional";
  if (min === 0) return `Elegí hasta ${max}`;
  if (min === max) return min === 1 ? "Elegí 1" : `Elegí ${min}`;
  return `Elegí entre ${min} y ${max}`;
}

// Selección inicial: la primera opción de los grupos obligatorios de una sola
// elección (ej: "Tamaño" arranca en el primero) para que el precio tenga
// sentido de entrada.
function seleccionInicial(groups: MenuOptionGroup[]): Record<string, string[]> {
  const init: Record<string, string[]> = {};
  for (const g of groups) {
    init[g.id] =
      g.min_select >= 1 && g.max_select === 1 && g.options[0]
        ? [g.options[0].id]
        : [];
  }
  return init;
}

export function ProductOptionsModal({
  open,
  onClose,
  business,
  product,
  groups,
  isOpen = true,
}: {
  open: boolean;
  onClose: () => void;
  business: CartBusiness;
  product: ModalProduct;
  groups: MenuOptionGroup[];
  isOpen?: boolean;
}) {
  const add = useCart((s) => s.add);
  const [selected, setSelected] = useState<Record<string, string[]>>(() =>
    seleccionInicial(groups),
  );
  const [qty, setQty] = useState(1);

  // Volver a abrir el mismo producto arranca limpio. Antes lo garantizaba el
  // desmontaje —el wrapper devolvía null al cerrar—, pero ahora el modal tiene
  // que seguir vivo los 200ms que dura la animación de salida. Es el patrón
  // que documenta React para estado derivado de props: ajustarlo durante el
  // render y no en un efecto, que pintaría un frame con la selección vieja.
  const [estabaAbierto, setEstabaAbierto] = useState(open);
  if (open !== estabaAbierto) {
    setEstabaAbierto(open);
    if (open) {
      setSelected(seleccionInicial(groups));
      setQty(1);
    }
  }

  // Elegir tamaño y tres gustos y perderlo todo por rozar el backdrop es la
  // forma más rápida de que alguien abandone el pedido. El fondo sólo cierra
  // si todavía no eligió nada; Escape y el botón de cerrar, siempre.
  const eligioAlgo =
    qty !== 1 || Object.values(selected).some((v) => v.length > 0);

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
  //
  // Los grupos sin opciones no cuentan: su mínimo no se puede cumplir ni
  // queriendo, así que exigirlo deja el botón "Agregar" apagado para siempre y
  // el producto imposible de pedir. queries.ts ya no los manda, pero la regla
  // vive también acá: es el último lugar antes de bloquearle la compra a
  // alguien, y no tiene que depender de que la query de arriba filtre bien.
  const missing = groups.filter(
    (g) => g.options.length > 0 && (selected[g.id]?.length ?? 0) < g.min_select,
  );
  const canAdd = isOpen && missing.length === 0;

  const confirm = () => {
    if (!canAdd) return;
    add(
      business,
      {
        productId: product.id,
        name: product.name,
        price: unitPrice,
        // La miniatura: en el carrito esta foto se dibuja a 56px (ver
        // product-card.tsx, misma decisión).
        imageUrl: product.image_thumb_url || product.image_url,
        selectedOptions,
      },
      qty,
    );
    onClose();
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      // Elegir tamaño y tres gustos y perderlo todo por rozar el fondo es la
      // forma más rápida de que alguien abandone el pedido. Escape y la X
      // cierran siempre; el fondo, sólo mientras no haya nada elegido.
      closeOnBackdrop={!eligioAlgo}
      closeOnDrag={!eligioAlgo}
      title={product.name}
      subtitle={`${groups.some((g) => g.options.some((o) => o.price_delta !== 0)) ? "Desde " : ""}${formatARS(product.price)}`}
      size="md"
      footer={isOpen ? (
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-1 bg-surface-container rounded-full p-0.5 shrink-0">
            <button
              type="button"
              onClick={() => setQty((q) => Math.max(1, q - 1))}
              aria-label="Quitar uno"
              className="size-11 rounded-full bg-surface-container-lowest text-primary flex items-center justify-center border border-outline-variant/60 piki-pressable"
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
              className="size-11 rounded-full bg-primary text-on-primary flex items-center justify-center piki-pressable"
            >
              <Plus className="size-4" />
            </button>
          </div>
          <button
            type="button"
            onClick={confirm}
            disabled={!canAdd}
            className="flex-1 flex items-center justify-center gap-2 bg-primary text-on-primary rounded-full min-h-13 px-5 font-bold text-body-md shadow-floating disabled:opacity-50 piki-pressable"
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
      ) : (
        <p role="status" className="text-body-sm text-on-surface-variant">El comercio no está recibiendo pedidos para este producto ahora. Podés consultar sus opciones y volver cuando esté disponible.</p>
      )}
    >
      <div className="space-y-5">
        {product.image_url && <div className="relative w-full aspect-[4/3] rounded-xl overflow-hidden bg-surface-container"><Image src={product.image_url} alt={product.name} fill sizes="(max-width: 640px) 90vw, 400px" className="object-contain" /></div>}
        {product.description && <p className="text-body-md text-on-surface-variant whitespace-pre-line">{product.description}</p>}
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
                          aria-pressed={isSel}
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
    </Modal>
  );
}
