"use client";

import { useState } from "react";
import Image from "next/image";
import { Plus, Minus } from "@/components/icons";
import { ProductImagePlaceholder } from "@/components/product-image-placeholder";
import { ProductOptionsModal } from "@/components/product-options-modal";
import { useCart, type CartBusiness } from "@/lib/cart-store";
import type { MenuOptionGroup } from "@/lib/queries";
import { formatARS } from "@/lib/utils";

type ProductCardProps = {
  product: {
    id: string;
    name: string;
    description?: string | null;
    price: number;
    image_url?: string | null;
    // Versión de 320px para la lista. La original se sigue usando en el modal,
    // donde la foto se ve grande.
    image_thumb_url?: string | null;
  };
  business: CartBusiness;
  categorySlug?: string | null;
  isOpen?: boolean;
  // Grupos de opciones asignados a este producto (tamaños, gustos, agregados…).
  // Si el producto tiene, el botón + abre el modal de elección en vez de
  // agregarlo directo.
  optionGroups?: MenuOptionGroup[];
};

export function ProductCard({
  product,
  business,
  categorySlug,
  isOpen = true,
  optionGroups,
}: ProductCardProps) {
  const add = useCart((s) => s.add);
  const inc = useCart((s) => s.inc);
  const dec = useCart((s) => s.dec);
  const [modalOpen, setModalOpen] = useState(false);

  const hasOptions = (optionGroups?.length ?? 0) > 0;
  // "Desde $X" solo si alguna opción cambia el precio; si todas suman $0
  // (ej: elegir gustos de helado al mismo precio) mostramos el precio pelado.
  const hasPriceVariation = (optionGroups ?? []).some((g) =>
    g.options.some((o) => o.price_delta !== 0),
  );

  // Sin opciones: una única línea con lineId === productId (el contador +/-
  // vive en la card). Con opciones: puede haber varias líneas (una por
  // combinación); mostramos el total y el + reabre el modal.
  //
  // Se suscribe a la CANTIDAD de este producto y no al array `items` entero:
  // zustand compara con Object.is y la identidad de `items` cambia en cada
  // add/inc/dec, así que suscribirse al array hacía que un toque en "+"
  // re-renderizara todas las cards montadas del catálogo — y en esta pantalla
  // están montadas todas, incluso las de categorías colapsadas. Con 200
  // productos, el retardo entre el toque y el contador se notaba.
  const inCartQty = useCart(
    (s) => s.items.find((i) => i.lineId === product.id)?.quantity ?? 0,
  );
  const inCart = inCartQty > 0 ? { quantity: inCartQty } : undefined;
  const totalQty = useCart((s) =>
    hasOptions
      ? s.items
          .filter((i) => i.productId === product.id)
          .reduce((a, i) => a + i.quantity, 0)
      : 0,
  );

  const openModal = () => setModalOpen(true);

  const addDirect = () =>
    add(business, {
      productId: product.id,
      name: product.name,
      price: product.price,
      imageUrl: product.image_url,
    });

  return (
    <div className="flex items-start gap-4 py-4">
      {/* ── Texto ── */}
      <div className="flex-1 min-w-0 flex flex-col gap-1 pt-0.5">
        <h4 className="text-body-md font-bold text-on-surface line-clamp-2 leading-snug">
          {product.name}
        </h4>
        {product.description ? (
          <p className="text-body-sm text-on-surface-variant line-clamp-2 leading-snug">
            {product.description}
          </p>
        ) : null}
        <p className="text-body-md font-black text-primary mt-1">
          {hasOptions && hasPriceVariation ? "Desde " : ""}
          {formatARS(product.price)}
        </p>
      </div>

      {/* ── Imagen + botón ── */}
      <div className="shrink-0 flex flex-col items-center gap-2">
        {/* Imagen */}
        <div className="relative size-24 rounded-2xl overflow-hidden bg-surface-container-high">
          {product.image_url ? (
            <>
              {/* El cuadro mide 96px, o sea unos 288 reales en una pantalla de
                  alta densidad. La original tiene 1280 de ancho: cuatro veces
                  más de lo que se puede mostrar acá, y esos bytes el teléfono
                  los descarta al dibujar. Cuando hay miniatura la usamos; si
                  todavía no se generó, cae en la original y se ve igual. */}
              <Image
                src={product.image_thumb_url || product.image_url}
                alt={product.name}
                fill
                sizes="96px"
                className="object-cover"
              />
              {/* Overlay oscuro si está cerrado */}
              {!isOpen && (
                <div className="absolute inset-0 bg-black/40 rounded-2xl" />
              )}
            </>
          ) : (
            <ProductImagePlaceholder size="md" category={categorySlug} />
          )}

          {/* Contador (arriba-izq) cuando el producto con opciones ya está en
              el carrito — como puede haber varias combinaciones, solo mostramos
              el total; el detalle y el +/- por línea viven en el carrito. */}
          {isOpen && hasOptions && totalQty > 0 && (
            <span className="absolute top-1 left-1 min-w-6 h-6 px-1.5 rounded-full bg-primary text-on-primary text-label-md font-black flex items-center justify-center shadow-md">
              {totalQty}
            </span>
          )}

          {/* Botón + flotando abajo-derecha:
              - con opciones: abre el modal (siempre)
              - sin opciones y aún no en carrito: agrega directo */}
          {isOpen && (hasOptions || !inCart) && (
            <button
              type="button"
              onClick={hasOptions ? openModal : addDirect}
              aria-label={
                hasOptions
                  ? `Elegir opciones de ${product.name}`
                  : `Agregar ${product.name} al carrito`
              }
              className="absolute bottom-1 right-1 size-11 rounded-full bg-primary text-on-primary flex items-center justify-center shadow-md animate-pop-in"
            >
              <Plus className="size-5" />
            </button>
          )}
        </div>

        {/* Counter +/- debajo de la imagen (solo productos SIN opciones) */}
        {isOpen && !hasOptions && inCart && (
          <div className="flex items-center gap-1 animate-counter-enter">
            <button
              type="button"
              onClick={() => dec(product.id)}
              aria-label="Quitar uno"
              className="size-11 rounded-full bg-surface-container text-primary flex items-center justify-center border border-outline-variant"
            >
              <Minus className="size-4" />
            </button>
            <span
              key={inCart.quantity}
              className="text-body-sm font-black text-on-surface w-5 text-center animate-qty-bump"
            >
              {inCart.quantity}
            </span>
            <button
              type="button"
              onClick={() => inc(product.id)}
              aria-label="Agregar uno"
              className="size-11 rounded-full bg-primary text-on-primary flex items-center justify-center"
            >
              <Plus className="size-4" />
            </button>
          </div>
        )}

        {/* Botón "Elegir" secundario para productos con opciones ya en carrito */}
        {isOpen && hasOptions && totalQty > 0 && (
          <button
            type="button"
            onClick={openModal}
            className="text-label-md font-semibold text-primary"
          >
            Agregar otra
          </button>
        )}
      </div>

      {hasOptions && (
        <ProductOptionsModal
          open={modalOpen}
          onClose={() => setModalOpen(false)}
          business={business}
          product={product}
          groups={optionGroups!}
        />
      )}
    </div>
  );
}
