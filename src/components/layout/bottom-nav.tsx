"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Home,
  ListOrdered,
  Heart,
  User,
  Gift,
} from "@/components/icons";
import { cn } from "@/lib/utils";

const items = [
  { href: "/inicio", label: "Inicio", icon: Home },
  { href: "/pedidos", label: "Pedidos", icon: ListOrdered },
  { href: "/beneficios", label: "Beneficios", icon: Gift },
  { href: "/favoritos", label: "Favoritos", icon: Heart },
  { href: "/perfil", label: "Perfil", icon: User },
];

// Beneficios conserva su lugar aunque cambien las campañas de la ciudad.
export function BottomNav() {
  const pathname = usePathname();
  return (
    <nav className="md:hidden fixed bottom-0 inset-x-0 z-40 bg-surface-container-lowest border-t border-outline-variant pb-[env(safe-area-inset-bottom)]">
      <ul className="grid grid-cols-5">
        {items.map(({ href, label, icon: Icon }) => {
          const active =
            href === "/beneficios" ? ["/beneficios", "/puntos", "/ruleta"].some((path) => pathname.startsWith(path)) : href === "/inicio" ? pathname === "/inicio" : pathname.startsWith(href);
          return (
            <li key={href}>
              <Link
                href={href}
                aria-current={active ? "page" : undefined}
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
