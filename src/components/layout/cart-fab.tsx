"use client";

import Link from "next/link";
import { ShoppingCart } from "@/components/icons";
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
      className="fixed bottom-20 md:bottom-6 right-4 md:right-6 z-50 flex items-center gap-3 bg-primary text-on-primary rounded-full pl-4 pr-5 py-3 shadow-floating hover:scale-[1.02] transition-transform"
    >
      <div className="relative">
        <ShoppingCart className="size-5" />
        <span className="absolute -top-2 -right-2 bg-on-primary text-primary text-[10px] font-bold rounded-full size-5 flex items-center justify-center">
          {itemCount}
        </span>
      </div>
      <span className="text-body-md font-semibold">Ver carrito</span>
      <span className="text-body-md font-bold">{formatARS(subtotal)}</span>
    </Link>
  );
}
