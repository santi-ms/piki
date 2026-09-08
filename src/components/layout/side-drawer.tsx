"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Home,
  ListOrdered,
  Heart,
  User,
  Store,
  Bike,
  Gift,
  Sparkles,
} from "@/components/icons";
import { cn } from "@/lib/utils";

// Acá entran las dos: es una lista vertical y no se pelean por un lugar como en
// la barra de abajo.
const items = [
  { href: "/inicio", label: "Inicio", icon: Home },
  { href: "/pedidos", label: "Pedidos", icon: ListOrdered },
  { href: "/puntos", label: "Puntos", icon: Sparkles },
  { href: "/ruleta", label: "Ruleta", icon: Gift },
  { href: "/favoritos", label: "Favoritos", icon: Heart },
  { href: "/perfil", label: "Perfil", icon: User },
];

export function SideDrawer({
  isOwner = false,
  isAdmin = false,
  isRider = false,
  cityName,
  cityProvince,
  conRuleta = true,
}: {
  isOwner?: boolean;
  isAdmin?: boolean;
  isRider?: boolean;
  cityName?: string;
  // La provincia sale de la ciudad y no está escrita fija: Goya y Paso de los
  // Libres son de Corrientes, y decirles "Misiones" es lo primero que nota
  // alguien de ahí.
  cityProvince?: string;
  // Igual que en la barra de abajo: en una ciudad sin ruleta no se muestra.
  conRuleta?: boolean;
}) {
  const pathname = usePathname();
  const visibles = conRuleta ? items : items.filter((i) => i.href !== "/ruleta");
  return (
    <nav className="hidden md:flex flex-col h-screen sticky top-0 w-72 shrink-0 bg-surface-container-low border-r border-outline-variant/60 py-6 px-3 z-40">
      <div className="px-4 mb-6">
        <h1 className="text-headline-xl text-primary font-black">Piki</h1>
        <p className="text-body-sm text-on-surface-variant mt-1">
          {cityName
            ? `${cityName}${cityProvince ? `, ${cityProvince}` : ""}`
            : "Argentina"}
        </p>
      </div>
      <ul className="flex-1 space-y-1">
        {visibles.map(({ href, label, icon: Icon }) => {
          const active =
            href === "/inicio" ? pathname === "/inicio" : pathname.startsWith(href);
          return (
            <li key={href}>
              <Link
                href={href}
                className={cn(
                  "flex items-center gap-3 px-4 py-2.5 rounded-lg text-body-md transition-colors",
                  active
                    // El fondo era bg-primary-container/20, un tinte durazno:
                    // el naranja encima daba 4,03 y el tinte en sí sólo se
                    // despegaba 1,29 del fondo del menú, o sea que casi no se
                    // veía. Sobre un gris neutro el mismo naranja llega a 4,61
                    // y la píldora se distingue.
                    ? "bg-surface-container text-primary font-semibold"
                    : "text-on-surface-variant hover:bg-surface-container-high hover:text-on-surface",
                )}
              >
                <Icon className="size-5" strokeWidth={active ? 2.4 : 2} />
                {label}
              </Link>
            </li>
          );
        })}
      </ul>
      {isAdmin && (
        <div className="px-2 mt-2 mb-1">
          <Link
            href="/admin-piki"
            className="flex items-center gap-3 px-4 py-2.5 rounded-lg text-body-md font-semibold bg-primary text-on-primary hover:opacity-95"
          >
            <Store className="size-5" />
            Panel de Piki
          </Link>
        </div>
      )}
      {isOwner && (
        <div className="px-2 mt-2 mb-1">
          <Link
            href="/admin"
            className="flex items-center gap-3 px-4 py-2.5 rounded-lg text-body-md font-semibold bg-primary text-on-primary hover:opacity-95"
          >
            <Store className="size-5" />
            Panel del comercio
          </Link>
        </div>
      )}
      {isRider && (
        <div className="px-2 mt-2 mb-1">
          <Link
            href="/rider"
            className="flex items-center gap-3 px-4 py-2.5 rounded-lg text-body-md font-semibold bg-tertiary text-on-tertiary hover:opacity-95"
          >
            <Bike className="size-5" />
            App del rider
          </Link>
        </div>
      )}
      <div className="px-4 pt-6 border-t border-outline-variant/40">
        <p className="text-label-md text-on-surface-variant">Versión MVP</p>
      </div>
    </nav>
  );
}
