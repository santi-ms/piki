"use client";

import { Bell, ChevronDown } from "@/components/icons";

type TopBarProps = {
  address?: string;
};

export function TopBar({ address }: TopBarProps) {
  const hasAddress = Boolean(address);
  const displayAddress = address ?? "¿Dónde entregamos?";

  return (
    <header className="sticky top-0 z-30 bg-primary">
      <div className="flex items-center gap-3 px-4 md:px-12 py-3">
        {/* Dirección — estilo PedidosYa */}
        <button type="button" className="flex-1 min-w-0 flex flex-col items-start">
          <span className="text-on-primary/75 text-label-md font-medium">
            {hasAddress ? "Entregar en" : "Piki Delivery"}
          </span>
          <div className="flex items-center gap-1">
            <span className="text-on-primary font-bold text-body-md truncate max-w-[240px]">
              {displayAddress}
            </span>
            <ChevronDown className="size-4 text-on-primary/80 shrink-0" />
          </div>
        </button>

        {/* Campana */}
        <button
          type="button"
          className="relative size-10 flex items-center justify-center shrink-0"
          aria-label="Notificaciones"
        >
          <Bell className="size-6 text-on-primary" />
          <span className="absolute top-1.5 right-1.5 size-2 bg-on-primary rounded-full" />
        </button>
      </div>
    </header>
  );
}
