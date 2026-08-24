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
    // Precio anterior de un producto en promo. Sólo se muestra tachado: lo que
    // se cobra siempre es `price`.
    compare_at_price?: number | string | null;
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

  // Promo: el precio anterior tachado y cuánto se ahorra.
  //
  // El porcentaje se redondea hacia abajo: si el ahorro real es 19,6% decimos
  // 19%, nunca 20%. Prometer de menos y cumplir de más; al revés es publicidad
  // que no se sostiene con la calculadora en la mano.
  //
  // La base ya garantiza compare_at_price > price, pero se vuelve a comprobar
  // acá: los precios los edita el comercio y esto se dibuja en la carta de
  // todos los clientes.
  const antes = Number(product.compare_at_price ?? 0);
  const enPromo = antes > product.price;
  const ahorroPct = enPromo
    ? Math.floor(((antes - product.price) / antes) * 100)
    : 0;

  const addDirect = () =>
    add(business, {
      productId: product.id,
      name: product.name,
      price: product.price,
      // La miniatura, no la original. En el carrito la foto se dibuja a 56px y
      // la original tiene 1280 de ancho: bajar eso para mostrarlo en un
      // cuadradito es tirar ancho de banda, y el egress de Supabase es el
      // límite que primero se toca (4,12 de 5 GB al 29/07, casi todo imágenes).
      imageUrl: product.image_thumb_url || product.image_url,
    });

  // Con opciones, la fila entera abre el modal. Antes lo único que se podía
  // tocar era el + de 44px sobre la foto: el nombre, la descripción, el precio
  // y la foto no hacían nada, y en un teléfono la reacción natural al ver una
  // hamburguesa con "Desde $12.000" es tocarla para ver qué incluye.
  //
  // Sin opciones NO se hace tocable a propósito: ahí no hay nada que abrir, y
  // la única acción posible sería agregar al carrito — que es exactamente lo
  // que no querés que pase por rozar la pantalla mientras scrolleás una carta
  // de 139 productos.
  const filaAbrible = isOpen && hasOptions;

  const texto = (
    <>
      <h4 className="text-body-md font-bold text-on-surface line-clamp-2 leading-snug">
        {product.name}
      </h4>
      {product.description ? (
        <p className="text-body-sm text-on-surface-variant line-clamp-2 leading-snug">
          {product.description}
        </p>
      ) : null}
      <p className="text-body-md font-black text-primary mt-1 flex items-baseline gap-x-2 gap-y-1 flex-wrap">
        <span>
          {hasOptions && hasPriceVariation ? "Desde " : ""}
          {formatARS(product.price)}
        </span>
        {enPromo && (
          <>
            <span className="text-body-sm font-semibold text-on-surface-variant line-through">
              {formatARS(antes)}
            </span>
            {/* Verde y no naranja: el precio de al lado ya es naranja y dos
                naranjas pegados se leen como un solo bloque. Además el verde
                dice "ahorrás" sin escribirlo. */}
            {ahorroPct > 0 && (
              <span className="text-label-md font-black bg-success text-on-success rounded-full px-2 py-0.5">
                -{ahorroPct}%
              </span>
            )}
          </>
        )}
      </p>
    </>
  );

  const foto = product.image_url ? (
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
      {!isOpen && <div className="absolute inset-0 bg-black/40 rounded-2xl" />}
    </>
  ) : (
    <ProductImagePlaceholder size="md" category={categorySlug} />
  );

  const cuadroFoto =
    "relative size-24 rounded-2xl overflow-hidden bg-surface-container-high";

  return (
    <div className="flex items-start gap-4 py-4">
      {/* ── Texto ── */}
      {filaAbrible ? (
        <button
          type="button"
          onClick={openModal}
          className="flex-1 min-w-0 flex flex-col gap-1 pt-0.5 text-left piki-pressable"
        >
          {texto}
        </button>
      ) : (
        <div className="flex-1 min-w-0 flex flex-col gap-1 pt-0.5">{texto}</div>
      )}

      {/* ── Imagen + botón ── */}
      <div className="shrink-0 flex flex-col items-center gap-2">
        <div className="relative">
          {/* La foto repite la acción del bloque de texto, que ya la anuncia
              con el nombre del producto, así que para un lector de pantalla es
              ruido: va con aria-hidden y queda sólo como zona táctil.
              Es un <div> y no un <button> a propósito. Con un <button> habría
              que sacarlo del tabulador con tabIndex={-1}, y aria-hidden sobre
              algo que igual puede recibir foco (con el mouse, o por código) es
              una violación formal de ARIA. Un div no es enfocable, así que la
              contradicción no existe: el teclado llega por el texto, el dedo
              por donde quiera. */}
          {filaAbrible ? (
            <div
              onClick={openModal}
              aria-hidden="true"
              className={`${cuadroFoto} cursor-pointer`}
            >
              {foto}
            </div>
          ) : (
            <div className={cuadroFoto}>{foto}</div>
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
              className="absolute bottom-1 right-1 size-11 rounded-full bg-primary text-on-primary flex items-center justify-center shadow-md animate-pop-in piki-pressable"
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
