"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Home,
  ListOrdered,
  Store,
  ChevronLeft,
  ShoppingBag,
  User,
  Wallet,
  LogOut,
  BookOpen,
  Plus,
  ChevronDown,
  QrCode,
} from "@/components/icons";
import { LogoutForm } from "@/components/logout-form";
import { cn } from "@/lib/utils";
import { usePedidosPendientes } from "./use-pedidos-pendientes";

type Business = { id: string; slug: string; name: string };

export function AdminNav({
  businesses,
  esAdmin = false,
  rolPorSlug = {},
}: {
  businesses: Business[];
  /** El dueño de Piki, que puede entrar al panel de cualquier comercio. */
  esAdmin?: boolean;
  /**
   * Qué es esta persona en cada uno de sus comercios: "owner" o "staff".
   *
   * Va por comercio y no como un solo booleano porque se puede ser dueño de un
   * local y empleado de otro, y el menú tiene que hablar del local en el que
   * estás parado.
   *
   * Esconder las secciones es cosmética: quien de verdad bloquea es soloDueno()
   * en cada pantalla, más la RLS. Se las saca del menú para no ofrecerle al
   * empleado puertas que lo van a rebotar.
   */
  rolPorSlug?: Record<string, "owner" | "staff" | null>;
}) {
  const pathname = usePathname();
  // Try to extract current business slug from /admin/[slug]/...
  const m = pathname.match(/^\/admin\/([^/]+)/);
  const currentSlug = m?.[1];
  const propio = businesses.find((b) => b.slug === currentSlug);
  // El admin no es dueño de ningún comercio, así que `businesses` le viene
  // vacío y el menú de secciones —que cuelga de haber encontrado el comercio
  // en esa lista— no se dibujaba: entraba al panel de un comercio y quedaba
  // sin forma de moverse a Menú, Pedidos o Promociones salvo tipeando la URL.
  // Con el slug alcanza para armar los links; el nombre lo pone la pantalla.
  const current =
    propio ??
    (esAdmin && currentSlug && currentSlug !== "nuevo"
      ? { id: currentSlug, slug: currentSlug, name: currentSlug }
      : undefined);

  // Pedidos esperando que los acepte, en vivo y en TODAS las pantallas del
  // panel. Antes esto sólo se sabía estando en el tablero o en la lista: el
  // comercio podía estar cargando la carta mientras un pedido se le
  // autocancelaba a los 15 minutos, sin que nada se lo dijera. El hook además
  // suena y vibra cuando el número sube.
  //
  // Va con `propio` y no con `current`: para el admin de Piki, `current.id` es
  // el slug y no un uuid, y además el que tiene que enterarse de un pedido es
  // el dueño del local, no él.
  const pendientes = usePedidosPendientes(propio?.id);

  // El rol del comercio en el que estamos parados. Fuera de un comercio
  // (/admin, /admin/nuevo) no hay secciones que esconder.
  const esEmpleado = currentSlug ? rolPorSlug[currentSlug] === "staff" : false;

  return (
    <>
      {/* ── Desktop sidebar ── */}
      <nav className="md:sticky md:top-0 md:h-dvh md:w-64 md:shrink-0 bg-surface-container-low border-b md:border-b-0 md:border-r border-outline-variant/60 flex md:flex-col items-stretch z-30 pt-safe md:pt-0">
        <div className="px-5 py-4 flex md:flex-col md:items-start gap-4 md:gap-3 items-center justify-between flex-1 md:flex-none">
          {/* En desktop la marca no muestra el chevron de "volver": leía como
              breadcrumb roto. La salida a la app queda explícita abajo, junto
              a cerrar sesión. En mobile el chevron sigue siendo la única
              vuelta atrás, así que ahí queda. */}
          <Link
            href="/inicio"
            className="text-headline-md text-primary font-black flex items-center gap-1"
          >
            <ChevronLeft className="size-4 md:hidden" />
            Piki
          </Link>
          {/* Con una sola sucursal el nombre es un cartel; con varias tiene que
              ser el switcher, porque en mobile no hay sidebar y la barra de
              abajo ya está llena. Sin esto un dueño de dos locales podía
              entrar a uno y no tenía cómo volver al otro desde el teléfono. */}
          {current && businesses.length > 1 ? (
            <Link
              href="/admin"
              className="md:hidden flex items-center justify-center gap-1 flex-1 min-w-0 text-body-sm font-semibold text-on-surface"
            >
              <span className="line-clamp-1">{current.name}</span>
              <ChevronDown className="size-4 shrink-0 text-on-surface-variant" />
            </Link>
          ) : current ? (
            <span className="md:hidden text-body-sm font-semibold text-on-surface line-clamp-1 flex-1 text-center">
              {current.name}
            </span>
          ) : null}
          <span className="hidden md:block text-label-md text-on-surface-variant">
            Panel del comercio
          </span>
          {/* En mobile la barra de abajo ya tiene sus cinco tabs, así que
              "Cómo funciona" entra acá arriba en vez de apretar una sexta. */}
          {current && (
            <Link
              href={`/admin/${current.slug}/ayuda`}
              aria-label="Cómo funciona Piki"
              className="md:hidden shrink-0 flex items-center justify-center size-9 rounded-full text-on-surface-variant hover:bg-surface-container-high transition-colors"
            >
              <BookOpen className="size-4" />
            </Link>
          )}
          {/* Logout — solo visible en mobile en la barra superior */}
          <LogoutForm className="md:hidden shrink-0">
            <button
              type="submit"
              aria-label="Cerrar sesión"
              className="flex items-center justify-center size-9 rounded-full text-on-surface-variant hover:bg-surface-container-high transition-colors"
            >
              <LogOut className="size-4" />
            </button>
          </LogoutForm>
        </div>

        {businesses.length > 0 && (
          <div className="hidden md:block px-3 mb-2">
            {/* Con una sola sucursal la etiqueta no agrega nada: arriba ya dice
                "Panel del comercio" y la fila muestra el nombre del local. */}
            {businesses.length > 1 && (
              <p className="text-label-md text-on-surface-variant px-2 mb-1">
                Mis sucursales
              </p>
            )}
            <ul className="space-y-1">
              {businesses.map((b) => (
                <li key={b.id}>
                  <Link
                    href={`/admin/${b.slug}`}
                    className={cn(
                      "flex items-center gap-2 px-3 py-2 rounded-lg text-body-sm",
                      currentSlug === b.slug
                        ? "bg-primary-container/20 text-primary font-semibold"
                        : "text-on-surface hover:bg-surface-container-high",
                    )}
                  >
                    <Store className="size-4" />
                    <span className="line-clamp-1">{b.name}</span>
                  </Link>
                </li>
              ))}
              {/* El alta de un segundo local existía en /admin/nuevo pero no
                  la linkeaba nadie desde adentro del panel. */}
              <li>
                <Link
                  href="/admin/nuevo"
                  className={cn(
                    "flex items-center gap-2 px-3 py-2 rounded-lg text-body-sm",
                    pathname === "/admin/nuevo"
                      ? "bg-primary-container/20 text-primary font-semibold"
                      : "text-on-surface-variant hover:bg-surface-container-high hover:text-on-surface",
                  )}
                >
                  <Plus className="size-4" />
                  Agregar sucursal
                </Link>
              </li>
            </ul>
          </div>
        )}

        {current && (
          <div className="hidden md:flex flex-col px-3 flex-1 overflow-y-auto">
            <ul className="space-y-1 mt-2 flex-1">
              <NavItem
                href={`/admin/${current.slug}`}
                active={pathname === `/admin/${current.slug}`}
                icon={<Home className="size-4" />}
                label="Dashboard"
              />
              <NavItem
                href={`/admin/${current.slug}/pedidos`}
                active={pathname.startsWith(`/admin/${current.slug}/pedidos`)}
                icon={<ListOrdered className="size-4" />}
                label="Pedidos"
                badge={pendientes}
              />
              {!esEmpleado && (
                <>
                  <NavItem
                    href={`/admin/${current.slug}/menu`}
                    active={pathname.startsWith(`/admin/${current.slug}/menu`)}
                    icon={<ShoppingBag className="size-4" />}
                    label="Menú"
                  />
                  <NavItem
                    href={`/admin/${current.slug}/ingresos`}
                    active={pathname.startsWith(`/admin/${current.slug}/ingresos`)}
                    icon={<Wallet className="size-4" />}
                    label="Ingresos"
                  />
                  <NavItem
                    href={`/admin/${current.slug}/promociones`}
                    active={pathname.startsWith(`/admin/${current.slug}/promociones`)}
                    icon={<QrCode className="size-4" />}
                    label="Promociones"
                  />
                  <NavItem
                    href={`/admin/${current.slug}/equipo`}
                    active={pathname.startsWith(`/admin/${current.slug}/equipo`)}
                    icon={<User className="size-4" />}
                    label="Equipo"
                  />
                  <NavItem
                    href={`/admin/${current.slug}/configuracion`}
                    active={pathname.startsWith(`/admin/${current.slug}/configuracion`)}
                    icon={<Store className="size-4" />}
                    label="Comercio"
                  />
                </>
              )}
              <NavItem
                href={`/admin/${current.slug}/ayuda`}
                active={pathname.startsWith(`/admin/${current.slug}/ayuda`)}
                icon={<BookOpen className="size-4" />}
                label="Cómo funciona"
              />
            </ul>
          </div>
        )}

        {/* Cerrar sesión va fuera del bloque de arriba a propósito: ese sólo
            existe cuando ya estás dentro de un comercio, así que mientras el
            comercio se está dando de alta (/admin/nuevo) o espera aprobación
            no había forma de salir de la sesión en desktop. mt-auto lo deja
            abajo de todo también cuando no hay menú arriba. */}
        <div className="hidden md:block px-3 py-3 mt-auto border-t border-outline-variant/60 space-y-1">
          <Link
            href="/inicio"
            className="flex items-center gap-2 px-3 py-2 rounded-lg text-body-sm text-on-surface-variant hover:bg-surface-container-high hover:text-on-surface transition-colors"
          >
            <ChevronLeft className="size-4" />
            Ver la app de clientes
          </Link>
          <LogoutForm>
            <button
              type="submit"
              className="flex items-center gap-2 px-3 py-2 rounded-lg text-body-sm text-on-surface-variant hover:bg-surface-container-high hover:text-on-surface w-full transition-colors"
            >
              <LogOut className="size-4" />
              Cerrar sesión
            </button>
          </LogoutForm>
        </div>
      </nav>

      {/* ── Mobile bottom tab bar (only when inside a specific business) ── */}
      {current && (
        <nav className="md:hidden fixed bottom-0 inset-x-0 z-40 bg-surface-container-low border-t border-outline-variant/60 flex pb-safe">
          <MobileTab
            href={`/admin/${current.slug}`}
            active={pathname === `/admin/${current.slug}`}
            icon={<Home className="size-5" />}
            label="Inicio"
          />
          <MobileTab
            href={`/admin/${current.slug}/pedidos`}
            active={pathname.startsWith(`/admin/${current.slug}/pedidos`)}
            icon={<ListOrdered className="size-5" />}
            label="Pedidos"
            badge={pendientes}
          />
          {/* El empleado atiende el mostrador desde el teléfono, así que ésta
              —y no el menú lateral, que en celular no existe— es la barra que
              de verdad tiene que respetar el rol. Menú, Ingresos y Local le
              quedarían todas en una pantalla de "no tenés permiso". */}
          {esEmpleado ? (
            <MobileTab
              href={`/admin/${current.slug}/ayuda`}
              active={pathname.startsWith(`/admin/${current.slug}/ayuda`)}
              icon={<BookOpen className="size-5" />}
              label="Ayuda"
            />
          ) : (
            <>
              <MobileTab
                href={`/admin/${current.slug}/menu`}
                active={pathname.startsWith(`/admin/${current.slug}/menu`)}
                icon={<ShoppingBag className="size-5" />}
                label="Menú"
              />
              <MobileTab
                href={`/admin/${current.slug}/ingresos`}
                active={pathname.startsWith(`/admin/${current.slug}/ingresos`)}
                icon={<Wallet className="size-5" />}
                label="Ingresos"
              />
              <MobileTab
                href={`/admin/${current.slug}/configuracion`}
                active={pathname.startsWith(`/admin/${current.slug}/configuracion`)}
                icon={<Store className="size-5" />}
                label="Local"
              />
            </>
          )}
        </nav>
      )}
    </>
  );
}

function NavItem({
  href,
  active,
  icon,
  label,
  badge = 0,
}: {
  href: string;
  active: boolean;
  icon: React.ReactNode;
  label: string;
  /** Pedidos esperando. 0 = no se dibuja nada. */
  badge?: number;
}) {
  return (
    <li>
      <Link
        href={href}
        className={cn(
          "flex items-center gap-2 px-3 py-2 rounded-lg text-body-sm",
          active
            ? "bg-primary text-on-primary font-semibold"
            : "text-on-surface-variant hover:bg-surface-container-high hover:text-on-surface",
        )}
      >
        {icon}
        {label}
        {badge > 0 && (
          <span
            className={cn(
              "ml-auto min-w-5 h-5 px-1.5 rounded-full text-label-sm font-black flex items-center justify-center tabular-nums",
              active ? "bg-on-primary text-primary" : "bg-error text-on-error",
            )}
          >
            {badge}
          </span>
        )}
      </Link>
    </li>
  );
}

function MobileTab({
  href,
  active,
  icon,
  label,
  badge = 0,
}: {
  href: string;
  active: boolean;
  icon: React.ReactNode;
  label: string;
  /** Pedidos esperando. 0 = no se dibuja nada. */
  badge?: number;
}) {
  return (
    <Link
      href={href}
      aria-current={active ? "page" : undefined}
      aria-label={badge > 0 ? `${label}, ${badge} esperando` : undefined}
      className={cn(
        "relative flex-1 flex flex-col items-center justify-center gap-0.5 py-2 text-[10px] font-semibold transition-colors",
        active
          ? "text-primary"
          : "text-on-surface-variant",
      )}
    >
      <span className="relative">
        {icon}
        {/* Sobre el ícono y no al lado: la pestaña mide 75px de ancho en un
            teléfono chico y una etiqueta al costado empujaría el texto. */}
        {badge > 0 && (
          <span className="absolute -top-1.5 -right-2.5 min-w-[18px] h-[18px] px-1 rounded-full bg-error text-on-error text-[10px] font-black flex items-center justify-center tabular-nums">
            {badge}
          </span>
        )}
      </span>
      {label}
    </Link>
  );
}
