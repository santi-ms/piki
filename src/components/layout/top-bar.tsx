"use client";

import { Bell, ChevronDown, MapPin } from "@/components/icons";

type TopBarProps = {
  address?: string;
  userInitials?: string;
};

export function TopBar({
  address,
  userInitials = "TÚ",
}: TopBarProps) {
  const hasAddress = Boolean(address);
  const displayAddress = address ?? "¿Dónde entregamos?";

  return (
    <>
      {/* Desktop */}
      <header className="hidden md:flex items-center justify-between sticky top-0 z-30 bg-surface/95 backdrop-blur-sm border-b border-outline-variant/40 px-12 h-16">
        <div className="flex items-center gap-2 bg-surface-container-low rounded-full px-4 py-2">
          <MapPin className={`size-4 ${hasAddress ? "text-primary" : "text-on-surface-variant"}`} />
          <span className={`text-body-sm ${hasAddress ? "" : "text-on-surface-variant"}`}>
            {hasAddress ? "Entregar en " : ""}<span className={hasAddress ? "font-medium" : ""}>{displayAddress}</span>
          </span>
          <ChevronDown className="size-4 text-on-surface-variant" />
        </div>
        <div className="flex items-center gap-3">
          <button
            type="button"
            className="relative size-10 rounded-full bg-surface-container-high flex items-center justify-center"
            aria-label="Notificaciones"
          >
            <Bell className="size-5 text-on-surface-variant" />
            <span className="absolute top-2 right-2 size-2 bg-error rounded-full border border-surface" />
          </button>
          <div className="size-9 rounded-full bg-primary-container/30 text-on-primary-container flex items-center justify-center text-label-md font-bold">
            {userInitials}
          </div>
        </div>
      </header>

      {/* Mobile */}
      <header className="md:hidden sticky top-0 z-30 bg-background/95 backdrop-blur-sm px-4 pt-3 pb-2">
        <div className="flex items-center justify-between">
          <div className="flex flex-col">
            {hasAddress && (
              <span className="text-label-md text-primary">Entregar en</span>
            )}
            <button
              type="button"
              className="flex items-center gap-1 text-on-surface"
            >
              <span className={hasAddress ? "text-headline-md" : "text-body-md text-on-surface-variant"}>
                {displayAddress}
              </span>
              <ChevronDown className={`size-4 ${hasAddress ? "text-primary" : "text-on-surface-variant"}`} />
            </button>
          </div>
          <button
            type="button"
            className="relative size-10 rounded-full bg-surface-container-high flex items-center justify-center shadow-card"
            aria-label="Notificaciones"
          >
            <Bell className="size-5 text-primary" />
            <span className="absolute top-2 right-2 size-2 bg-error rounded-full border border-surface" />
          </button>
        </div>
      </header>
    </>
  );
}
