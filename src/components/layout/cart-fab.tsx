"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { ShoppingCart } from "@/components/icons";
import { useCart } from "@/lib/cart-store";
import { formatARS } from "@/lib/utils";

export function CartFab() {
  const pathname = usePathname();
  const itemCount = useCart((s) =>
    s.items.reduce((acc, i) => acc + i.quantity, 0),
  );
  const subtotal = useCart((s) =>
    s.items.reduce((acc, i) => acc + i.quantity * i.price, 0),
  );

  // Ya estamos viendo/cerrando el carrito acá — mostrar el FAB encima es
  // redundante (y en /carrito tapaba al botón real "Ir al checkout").
  if (pathname === "/carrito" || pathname.startsWith("/checkout")) return null;

  if (itemCount === 0) return null;

  return (
    <Link
      href="/carrito"
      aria-label={`Ver carrito · ${itemCount} producto${itemCount > 1 ? "s" : ""} · ${formatARS(subtotal)}`}
      // `animate-slide-up` entra sola: este componente se monta recién cuando
      // el carrito pasa de vacío a tener algo, así que la animación coincide
      // exactamente con el momento de agregar el primer producto. Antes la
      // barra aparecía de un frame para el otro, sin nada que conectara el
      // toque en "+" con la barra que se materializaba abajo.
      className="piki-pressable animate-slide-up fixed z-50 bottom-[var(--piki-nav-h)] left-4 right-4 md:bottom-6 md:left-auto md:right-6 md:w-auto flex items-center gap-3 bg-primary text-on-primary rounded-xl px-4 py-3 shadow-floating"
    >
      <span className="relative shrink-0">
        <ShoppingCart className="size-5" />
        {/* El `key` es lo que hace el rebote: al cambiar la cantidad React
            reemplaza el nodo y la animación vuelve a correr desde cero. Sin
            esto, agregar el segundo y el tercer producto no producía ninguna
            señal — la barra ya estaba ahí y el número cambiaba en silencio.
            Mismo truco que ya usa el contador del carrito. */}
        <span
          key={itemCount}
          className="animate-qty-bump absolute -top-2 -right-2.5 size-5 rounded-full bg-on-primary/20 flex items-center justify-center text-label-md font-black border border-on-primary/30"
        >
          {itemCount}
        </span>
      </span>
      <span className="text-body-md font-bold">Ver carrito</span>
      {/* El importe rebota igual que el contador: es el número que la gente
          mira de reojo para saber en cuánto va el pedido. Mismo `key`. */}
      <span
        key={subtotal}
        className="animate-qty-bump ml-auto text-body-md font-bold"
      >
        {formatARS(subtotal)}
      </span>
    </Link>
  );
}
