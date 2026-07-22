"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

export function MarketingHeader() {
  const pathname = usePathname();
  // En la home el hero ya muestra la marca "piki", así que evitamos
  // duplicarla en la barra. En el resto de las páginas el wordmark
  // funciona como marca y link de vuelta al inicio.
  const isHome = pathname === "/";

  return (
    <header className="sticky top-0 z-40 bg-background/80 backdrop-blur-md border-b border-outline-variant/40 pt-safe">
      <div className="max-w-7xl mx-auto px-4 md:px-8 h-14 flex items-center justify-between">
        {isHome ? (
          <span aria-hidden />
        ) : (
          <Link
            href="/"
            className="text-headline-md font-black text-primary tracking-tight"
          >
            Piki
          </Link>
        )}
        <nav className="flex items-center gap-1">
          <Link
            href="/iniciar-sesion"
            className="hidden sm:inline-flex items-center px-3 py-1.5 rounded-full text-body-sm font-semibold text-on-surface hover:bg-surface-container"
          >
            Iniciar sesión
          </Link>
          <Link
            href="/registro?tipo=cliente"
            className="inline-flex items-center px-3 py-1.5 rounded-full text-body-sm font-bold bg-primary text-on-primary hover:opacity-95"
          >
            Probar Piki
          </Link>
        </nav>
      </div>
    </header>
  );
}
