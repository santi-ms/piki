"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Home, ListOrdered, Heart, User } from "@/components/icons";
import { cn } from "@/lib/utils";

const items = [
  { href: "/inicio", label: "Inicio", icon: Home },
  { href: "/pedidos", label: "Pedidos", icon: ListOrdered },
  { href: "/favoritos", label: "Favoritos", icon: Heart },
  { href: "/perfil", label: "Perfil", icon: User },
];

export function BottomNav() {
  const pathname = usePathname();
  return (
    <nav className="md:hidden fixed bottom-0 inset-x-0 z-40 bg-surface-container-lowest border-t border-outline-variant pb-[env(safe-area-inset-bottom)]">
      <ul className="grid grid-cols-4 px-1">
        {items.map(({ href, label, icon: Icon }) => {
          const active =
            href === "/inicio" ? pathname === "/inicio" : pathname.startsWith(href);
          return (
            <li key={href}>
              <Link
                href={href}
                className="flex flex-col items-center justify-center gap-0.5 py-2"
              >
                <span
                  className={cn(
                    "flex items-center justify-center w-12 h-8 rounded-full transition-colors duration-200",
                    active ? "bg-primary/12" : "bg-transparent",
                  )}
                >
                  <Icon
                    className={cn(
                      "size-5 transition-colors duration-200",
                      active ? "text-primary" : "text-on-surface-variant",
                    )}
                    strokeWidth={active ? 2.5 : 2}
                    fill={active ? "currentColor" : "none"}
                    fillOpacity={active ? 0.15 : 0}
                  />
                </span>
                <span
                  className={cn(
                    "text-label-md transition-colors duration-200",
                    active ? "text-primary font-bold" : "text-on-surface-variant",
                  )}
                >
                  {label}
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
