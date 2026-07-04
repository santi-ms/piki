"use client";

import Link from "next/link";
import { ShoppingBag } from "@/components/icons";
import { useCart } from "@/lib/cart-store";
import { formatARS } from "@/lib/utils";

export function CartFab() {
  const itemCount = useCart((s) =>
    s.items.reduce((acc, i) => acc + i.quantity, 0),
  );
  const subtotal = useCart((s) =>
    s.items.reduce((acc, i) => acc + i.quantity * i.price, 0),
  );

  if (itemCount === 0) return null;

  return (
    <Link
      href="/carrito"
      aria-label={`Ver carrito · ${itemCount} producto${itemCount > 1 ? "s" : ""} · ${formatARS(subtotal)}`}
      className="fixed z-50 bottom-[72px] left-4 right-4 md:bottom-6 md:left-auto md:right-6 md:w-auto flex items-center gap-3 bg-primary text-on-primary rounded-2xl px-4 py-3.5 shadow-floating hover:scale-[1.01] active:scale-[0.99] transition-transform"
    >
      <span className="relative shrink-0">
        <ShoppingBag className="size-5" />
        <span className="absolute -top-2 -right-2 size-5 rounded-full bg-on-primary/20 flex items-center justify-center text-label-md font-black">
          {itemCount}
        </span>
      </span>
      <span className="text-body-md font-bold">Ver carrito</span>
      <span className="ml-auto text-body-md font-bold">
        {formatARS(subtotal)}
      </span>
    </Link>
  );
}
