"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  TrendingUp,
  Wallet,
  ListOrdered,
  Sparkles,
  LifeBuoy,
  Pencil,
  LogOut,
  ChevronLeft,
  ChevronRight,
  X,
  Home,
  Camera,
  MapPin,
  AlertCircle,
  Bell,
} from "@/components/icons";
import { LogoutForm } from "@/components/logout-form";
import { AdminCitySelector } from "./admin-city-selector";

const NAV_ITEMS = [
  { href: "/admin-piki", label: "Inicio", icon: Home, exact: true },
  { href: "/admin-piki/metricas", label: "Métricas", icon: TrendingUp, exact: false },
  { href: "/admin-piki/liquidacion", label: "Liquidación", icon: Wallet, exact: false },
  { href: "/admin-piki/pedidos", label: "Pedidos", icon: ListOrdered, exact: false },
  { href: "/admin-piki/reembolsos", label: "Reembolsos", icon: AlertCircle, exact: false },
  { href: "/admin-piki/portadas", label: "Portadas", icon: Camera, exact: false },
  { href: "/admin-piki/ciudades", label: "Ciudades", icon: MapPin, exact: false },
  { href: "/admin-piki/lista-de-espera", label: "Lista de espera", icon: Bell, exact: false },
  { href: "/admin-piki/cupones", label: "Cupones", icon: Sparkles, exact: false },
  { href: "/admin-piki/soporte", label: "Soporte", icon: LifeBuoy, exact: false },
  { href: "/admin-piki/settings", label: "Configuración", icon: Pencil, exact: false },
];

// Hamburger icon (three lines)
function HamburgerIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} className="size-5">
      <line x1="3" y1="6" x2="21" y2="6" />
      <line x1="3" y1="12" x2="21" y2="12" />
      <line x1="3" y1="18" x2="21" y2="18" />
    </svg>
  );
}

export function AdminSidebar({
  cities = [],
  adminCity = null,
}: {
  cities?: { slug: string; name: string }[];
  adminCity?: string | null;
}) {
  const pathname = usePathname();
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  function isActive(href: string, exact: boolean) {
    if (exact) return pathname === href;
    return pathname.startsWith(href);
  }

  const sidebarContent = (
    <div className="flex flex-col h-full">
      {/* Logo / header */}
      <div
        className={`flex items-center border-b border-white/10 h-14 px-4 ${
          collapsed ? "justify-center" : "justify-between"
        }`}
      >
        {!collapsed ? (
          <Link
            href="/admin-piki"
            className="text-body-lg font-black tracking-tight"
            onClick={() => setMobileOpen(false)}
          >
            Piki Admin
          </Link>
        ) : (
          <span className="text-body-lg font-black">P</span>
        )}

        {/* Cerrar en mobile */}
        <button
          onClick={() => setMobileOpen(false)}
          className="md:hidden text-white/50 hover:text-white ml-auto"
          aria-label="Cerrar menú"
        >
          <X className="size-5" />
        </button>

        {/* Colapsar en desktop */}
        <button
          onClick={() => setCollapsed(!collapsed)}
          className="hidden md:flex text-white/40 hover:text-white transition-colors"
          aria-label={collapsed ? "Expandir sidebar" : "Colapsar sidebar"}
        >
          {collapsed ? (
            <ChevronRight className="size-4" />
          ) : (
            <ChevronLeft className="size-4" />
          )}
        </button>
      </div>

      {/* Selector de ciudad global — filtra todas las vistas del panel */}
      <AdminCitySelector cities={cities} current={adminCity} collapsed={collapsed} />

      {/* Nav links */}
      <nav className="flex-1 py-3 overflow-y-auto space-y-0.5">
        {NAV_ITEMS.map(({ href, label, icon: Icon, exact }) => {
          const active = isActive(href, exact);
          return (
            <Link
              key={href}
              href={href}
              onClick={() => setMobileOpen(false)}
              title={collapsed ? label : undefined}
              className={`
                flex items-center gap-3 mx-2 px-3 py-2.5 rounded-xl
                text-body-sm font-medium transition-colors
                ${
                  active
                    ? "bg-primary text-on-primary"
                    : "text-white/65 hover:bg-white/10 hover:text-white"
                }
                ${collapsed ? "justify-center" : ""}
              `}
            >
              <Icon className="size-5 shrink-0" />
              {!collapsed && <span>{label}</span>}
            </Link>
          );
        })}
      </nav>

      {/* Footer */}
      <div className="border-t border-white/10 p-2 space-y-1">
        {!collapsed && (
          <Link
            href="/inicio"
            className="flex items-center gap-3 px-3 py-2 rounded-xl text-label-sm text-white/40 hover:text-white/70 transition-colors"
          >
            ← Volver a la app
          </Link>
        )}
        <LogoutForm>
          <button
            type="submit"
            title={collapsed ? "Cerrar sesión" : undefined}
            className={`
              w-full flex items-center gap-3 px-3 py-2.5 rounded-xl
              text-white/50 hover:bg-white/10 hover:text-white transition-colors
              text-body-sm font-medium
              ${collapsed ? "justify-center" : ""}
            `}
          >
            <LogOut className="size-5 shrink-0" />
            {!collapsed && <span>Cerrar sesión</span>}
          </button>
        </LogoutForm>
      </div>
    </div>
  );

  return (
    <>
      {/* ── MOBILE: barra superior fija ── */}
      {/* El div de afuera cubre hasta el borde real de la pantalla (para que
          el fondo oscuro tape el notch/isla dinámica) y empuja el contenido
          hacia abajo con safe-area-inset-top — sin esto, en iPhones con
          notch el botón de hamburguesa queda debajo del reloj/batería del
          sistema, imposible de tocar. */}
      <div
        className="md:hidden fixed top-0 inset-x-0 z-30 bg-[#1c1c1c]"
        style={{ paddingTop: "env(safe-area-inset-top)" }}
      >
        <div className="h-14 text-white flex items-center justify-between px-4">
          <Link href="/admin-piki" className="text-body-md font-black">
            Piki Admin
          </Link>
          <button
            onClick={() => setMobileOpen(true)}
            className="text-white/70 hover:text-white"
            aria-label="Abrir menú"
          >
            <HamburgerIcon />
          </button>
        </div>
      </div>

      {/* ── MOBILE: overlay de fondo ── */}
      {mobileOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/60 md:hidden"
          onClick={() => setMobileOpen(false)}
        />
      )}

      {/* ── MOBILE: panel deslizable ── */}
      <aside
        className={`
          fixed top-0 left-0 h-full z-50 w-64 bg-[#1c1c1c] text-white
          transition-transform duration-200
          md:hidden
          ${mobileOpen ? "translate-x-0" : "-translate-x-full"}
        `}
      >
        {sidebarContent}
      </aside>

      {/* ── DESKTOP: sidebar fijo en el layout ── */}
      <aside
        className={`
          hidden md:flex flex-col flex-shrink-0
          sticky top-0 h-screen
          bg-[#1c1c1c] text-white
          transition-all duration-200
          ${collapsed ? "w-[68px]" : "w-56"}
        `}
      >
        {sidebarContent}
      </aside>
    </>
  );
}
