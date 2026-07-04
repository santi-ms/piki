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
  /** Si el comercio está cerrado, los botones de agregar/quitar se deshabilitan. */
  isOpen?: boolean;
};

export function ProductCard({
  product,
  business,
  categorySlug,
  isOpen = true,
}: ProductCardProps) {
  const inCart = useCart((s) =>
    s.items.find((i) => i.productId === product.id),
  );
  const add = useCart((s) => s.add);
  const inc = useCart((s) => s.inc);
  const dec = useCart((s) => s.dec);

  return (
    <div className="flex items-center gap-3 bg-surface-container-lowest rounded-2xl p-3.5 shadow-card border border-outline-variant/50">
      {product.image_url ? (
        <div className="relative size-20 rounded-xl overflow-hidden shrink-0 bg-surface-container-high">
          <Image
            src={product.image_url}
            alt={product.name}
            fill
            sizes="80px"
            className="object-cover"
          />
        </div>
      ) : (
        <ProductImagePlaceholder size="md" category={categorySlug} />
      )}
      <div className="flex-1 min-w-0">
        <h4 className="text-body-md font-bold text-on-surface line-clamp-1">
          {product.name}
        </h4>
        {product.description ? (
          <p className="text-body-sm text-on-surface-variant line-clamp-2 mt-0.5">
            {product.description}
          </p>
        ) : null}
        <p className="text-body-lg font-black text-primary mt-1.5">
          {formatARS(product.price)}
        </p>
      </div>

      <div className="shrink-0">
        {!isOpen ? (
          <span className="text-label-md text-on-surface-variant bg-surface-container px-3 py-1.5 rounded-full">
            Cerrado
          </span>
        ) : inCart ? (
          /* Counter +/- — entra con spring animation */
          <div className="flex items-center gap-1.5 bg-primary-container/20 rounded-full p-1 animate-counter-enter">
            <button
              type="button"
              onClick={() => dec(product.id)}
              aria-label="Quitar uno"
              className="size-10 rounded-full bg-surface-container-lowest text-primary flex items-center justify-center"
            >
              <Minus className="size-4" />
            </button>

            {/* key={quantity} → React remonta el span → re-dispara el bump */}
            <span
              key={inCart.quantity}
              className="text-body-md font-bold text-on-surface w-5 text-center animate-qty-bump"
            >
              {inCart.quantity}
            </span>

            <button
              type="button"
              onClick={() => inc(product.id)}
              aria-label="Agregar uno"
              className="size-10 rounded-full bg-primary text-on-primary flex items-center justify-center"
            >
              <Plus className="size-4" />
            </button>
          </div>
        ) : (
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
            /* active:scale-[0.97] ya está en el global, pero override
               para este botón específico que tiene hover:scale-105 */
            className="size-10 rounded-full bg-primary text-on-primary flex items-center justify-center hover:scale-110 active:scale-95 transition-transform duration-150"
            style={{ transitionTimingFunction: "cubic-bezier(0.23,1,0.32,1)" }}
            aria-label={`Agregar ${product.name} al carrito`}
          >
            <Plus className="size-5" />
          </button>
        )}
      </div>
    </div>
  );
}
