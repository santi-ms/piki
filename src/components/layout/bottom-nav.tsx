"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Home,
  ListOrdered,
  Heart,
  User,
  Gift,
  Sparkles,
} from "@/components/icons";
import { cn } from "@/lib/utils";

const items = [
  { href: "/inicio", label: "Inicio", icon: Home },
  { href: "/pedidos", label: "Pedidos", icon: ListOrdered },
  { href: "/puntos", label: "Puntos", icon: Sparkles },
  { href: "/ruleta", label: "Ruleta", icon: Gift },
  { href: "/favoritos", label: "Favoritos", icon: Heart },
  { href: "/perfil", label: "Perfil", icon: User },
];

// La barra tiene lugar para cinco. Puntos y Ruleta se disputan el mismo, y gana
// la ruleta cuando la ciudad la tiene prendida: es por tiempo limitado, mientras
// que los puntos están siempre y además cuelgan del perfil. Con las dos apagadas
// no pasa: hoy ninguna ciudad tiene ruleta.
//
// `conRuleta` viene del layout, que ya sabe la ciudad elegida. La pantalla de la
// ruleta igual se defiende sola por si entran de una URL guardada.
export function BottomNav({ conRuleta = true }: { conRuleta?: boolean }) {
  const pathname = usePathname();
  const ocultar = conRuleta ? "/puntos" : "/ruleta";
  const visibles = items.filter((i) => i.href !== ocultar);
  return (
    <nav className="md:hidden fixed bottom-0 inset-x-0 z-40 bg-surface-container-lowest border-t border-outline-variant pb-[env(safe-area-inset-bottom)]">
      <ul className={cn("grid", visibles.length === 5 ? "grid-cols-5" : "grid-cols-4")}>
        {visibles.map(({ href, label, icon: Icon }) => {
          const active =
            href === "/inicio" ? pathname === "/inicio" : pathname.startsWith(href);
          return (
            <li key={href}>
              <Link
                href={href}
                className="piki-pressable flex flex-col items-center justify-center gap-0.5 py-2.5"
              >
                <Icon
                  className={cn(
                    "size-6 transition-colors",
                    active ? "text-primary" : "text-on-surface-variant",
                  )}
                  strokeWidth={active ? 2.5 : 2}
                />
                <span
                  className={cn(
                    "text-label-md font-semibold transition-colors",
                    active ? "text-primary" : "text-on-surface-variant",
                  )}
                >
                  {label}
                </span>
                {/* Indicador activo — punto abajo como PedidosYa */}
                {active && (
                  <span className="size-1 rounded-full bg-primary mt-0.5" />
                )}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
