"use client";

import Image from "next/image";
import { Bell, ChevronDown, MapPin } from "@/components/icons";

type TopBarProps = {
  address?: string;
};

export function TopBar({ address }: TopBarProps) {
  const hasAddress = Boolean(address);
  const displayAddress = address ?? "¿Dónde entregamos?";

  return (
    <>
      {/* Desktop */}
      <header className="hidden md:flex items-center justify-between sticky top-0 z-30 bg-surface-container-lowest/95 backdrop-blur-sm border-b border-outline-variant px-12 h-16 shadow-card">
        {/* Logo */}
        <div className="flex items-center gap-2.5 shrink-0">
          <Image
            src="/piki-logo.png"
            alt="Piki"
            width={34}
            height={34}
            className="rounded-xl"
          />
          <span className="text-headline-md font-black text-primary tracking-tight">
            piki
          </span>
        </div>

        {/* Address selector */}
        <button
          type="button"
          className="flex items-center gap-2 bg-surface-container rounded-full px-4 py-2 hover:bg-surface-container-high transition-colors"
        >
          <MapPin className={`size-4 ${hasAddress ? "text-primary" : "text-on-surface-variant"}`} />
          <span className="text-body-sm text-on-surface-variant">
            {hasAddress ? "Entregar en " : ""}
            <span className={hasAddress ? "font-semibold text-on-surface" : ""}>
              {displayAddress}
            </span>
          </span>
          <ChevronDown className="size-4 text-on-surface-variant" />
        </button>

        {/* Actions */}
        <button
          type="button"
          className="relative size-10 rounded-full bg-surface-container hover:bg-surface-container-high transition-colors flex items-center justify-center"
          aria-label="Notificaciones"
        >
          <Bell className="size-5 text-on-surface-variant" />
          <span className="absolute top-2 right-2 size-2 bg-error rounded-full border-2 border-surface-container-lowest" />
        </button>
      </header>

      {/* Mobile */}
      <header className="md:hidden sticky top-0 z-30 bg-surface-container-lowest/95 backdrop-blur-sm border-b border-outline-variant px-4 pt-3 pb-3">
        <div className="flex items-center gap-3">
          {/* Logo mark */}
          <Image
            src="/piki-logo.png"
            alt="Piki"
            width={32}
            height={32}
            className="rounded-[10px] shrink-0"
          />

          {/* Address */}
          <button type="button" className="flex-1 min-w-0 flex flex-col items-start">
            <span className="text-label-md text-primary font-semibold">
              {hasAddress ? "Entregar en" : "Piki Delivery"}
            </span>
            <div className="flex items-center gap-1 max-w-full">
              <span
                className={`text-body-sm font-semibold text-on-surface truncate ${
                  !hasAddress ? "text-on-surface-variant font-normal" : ""
                }`}
              >
                {displayAddress}
              </span>
              <ChevronDown className="size-4 text-on-surface-variant shrink-0" />
            </div>
          </button>

          {/* Bell */}
          <button
            type="button"
            className="relative size-10 rounded-full bg-surface-container flex items-center justify-center shrink-0"
            aria-label="Notificaciones"
          >
            <Bell className="size-5 text-on-surface-variant" />
            <span className="absolute top-2 right-2 size-2 bg-error rounded-full border-2 border-surface-container-lowest" />
          </button>
        </div>
      </header>
    </>
  );
}
