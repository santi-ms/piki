"use client";

import Link from "next/link";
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
      className="fixed z-50 bottom-20 left-4 right-4 md:bottom-6 md:left-auto md:right-6 flex items-center gap-3 bg-primary text-on-primary rounded-full px-4 py-3.5 shadow-floating hover:scale-[1.01] active:scale-[0.99] transition-transform"
    >
      {/* Contador en círculo (estilo barra de delivery) */}
      <span className="size-7 rounded-full bg-on-primary/20 flex items-center justify-center text-label-md font-bold shrink-0">
        {itemCount}
      </span>
      <span className="text-body-md font-bold">Ver carrito</span>
      <span className="ml-auto text-body-md font-bold">
        {formatARS(subtotal)}
      </span>
    </Link>
  );
}
