import type { Metadata } from "next";
import Link from "next/link";
import { getCurrentUser } from "@/lib/supabase/auth";

export const metadata: Metadata = {
  title: "Piki — Tu delivery en Oberá",
  description:
    "Pedí comida, farmacia, supermercado y más en Oberá. Repartidores locales, comisión justa para los comercios, listo en 30 minutos.",
};

export default async function LandingLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const user = await getCurrentUser();
  const isLoggedIn = Boolean(user);

  return (
    <div className="bg-background text-on-surface flex flex-col min-h-dvh">
      <div className="flex-1">{children}</div>
      <MarketingFooter isLoggedIn={isLoggedIn} />
    </div>
  );
}

function MarketingFooter({ isLoggedIn }: { isLoggedIn: boolean }) {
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
          {isLoggedIn && (
            <Link
              href="/perfil/soporte"
              className="text-on-surface-variant hover:text-on-surface"
            >
              Soporte
            </Link>
          )}
        </nav>
      </div>
    </footer>
  );
}
