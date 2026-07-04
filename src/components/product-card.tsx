"use client";

import Image from "next/image";
import { Plus, Minus } from "@/components/icons";
import { ProductImagePlaceholder } from "@/components/product-image-placeholder";
import { useCart } from "@/lib/cart-store";
import { formatARS } from "@/lib/utils";

type ProductCardProps = {
  product: {
    id: string;
    name: string;
    description?: string | null;
    price: number;
    image_url?: string | null;
  };
  business: { id: string; name: string; slug: string };
  categorySlug?: string | null;
  isOpen?: boolean;
};

export function ProductCard({
  product,
  business,
  categorySlug,
  isOpen = true,
}: ProductCardProps) {
  const inCart = useCart((s) => s.items.find((i) => i.productId === product.id));
  const add = useCart((s) => s.add);
  const inc = useCart((s) => s.inc);
  const dec = useCart((s) => s.dec);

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
          {formatARS(product.price)}
        </p>
      </div>

      {/* ── Imagen + botón ── */}
      <div className="shrink-0 flex flex-col items-center gap-2">
        {/* Imagen */}
        <div className="relative size-24 rounded-2xl overflow-hidden bg-surface-container-high">
          {product.image_url ? (
            <>
              <Image
                src={product.image_url}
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

          {/* Botón + flotando abajo-derecha cuando NO está en carrito */}
          {isOpen && !inCart && (
            <button
              type="button"
              onClick={() =>
                add(business, {
                  productId: product.id,
                  name: product.name,
                  price: product.price,
                  imageUrl: product.image_url,
                })
              }
              aria-label={`Agregar ${product.name} al carrito`}
              className="absolute bottom-1.5 right-1.5 size-8 rounded-full bg-primary text-on-primary flex items-center justify-center shadow-md animate-pop-in"
            >
              <Plus className="size-4" />
            </button>
          )}
        </div>

        {/* Counter +/- debajo de la imagen cuando YA está en carrito */}
        {isOpen && inCart && (
          <div className="flex items-center gap-1.5 animate-counter-enter">
            <button
              type="button"
              onClick={() => dec(product.id)}
              aria-label="Quitar uno"
              className="size-7 rounded-full bg-surface-container text-primary flex items-center justify-center border border-outline-variant"
            >
              <Minus className="size-3.5" />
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
              className="size-7 rounded-full bg-primary text-on-primary flex items-center justify-center"
            >
              <Plus className="size-3.5" />
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
