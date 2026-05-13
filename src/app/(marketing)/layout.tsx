import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Piki — Tu delivery en Oberá",
  description:
    "Pedí comida, farmacia, supermercado y más en Oberá. Repartidores locales, comisión justa para los comercios, listo en 30 minutos.",
};

// Plain (non-async) layout. The previous version hit getCurrentUser() just to
// hide one footer link, which made every marketing page wait for a Supabase
// roundtrip and prevented the browser from prefetching /iniciar-sesion and
// /registro. The 'Soporte' link is fine to show always — unauthenticated
// users that click it land on the support page which itself handles the
// redirect to login.
export default function LandingLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="bg-background text-on-surface flex flex-col min-h-dvh">
      <div className="flex-1">{children}</div>
      <MarketingFooter />
    </div>
  );
}

function MarketingFooter() {
  return (
    <footer className="border-t border-outline-variant/40 bg-surface-container-low/40">
      <div className="max-w-5xl mx-auto px-6 py-8 flex flex-col md:flex-row items-center justify-between gap-4 text-body-sm">
        <p className="text-on-surface-variant">
          © 2026 Piki · Oberá, Misiones
        </p>
        <nav className="flex flex-wrap items-center gap-x-5 gap-y-2 justify-center">
          <Link
            href="/sobre"
            className="text-on-surface-variant hover:text-on-surface"
          >
            Sobre Piki
          </Link>
          <Link
            href="/contacto"
            className="text-on-surface-variant hover:text-on-surface"
          >
            Contacto
          </Link>
          <Link
            href="/legales/terminos"
            className="text-on-surface-variant hover:text-on-surface"
          >
            Términos
          </Link>
          <Link
            href="/legales/privacidad"
            className="text-on-surface-variant hover:text-on-surface"
          >
            Privacidad
          </Link>
        </nav>
      </div>
    </footer>
  );
}
