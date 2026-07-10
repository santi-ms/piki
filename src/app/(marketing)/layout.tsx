import type { Metadata } from "next";
import Link from "next/link";
import { MarketingHeader } from "./_components/marketing-header";

export const metadata: Metadata = {
  // absolute evita que el template del root layout agregue "· Piki" de más
  title: { absolute: "Piki — Delivery local en Oberá y El Dorado, Misiones" },
  description:
    "Pedí comida, farmacia, supermercado y más en tu ciudad. Repartidores locales, comisión justa para los comercios, listo en 30 minutos.",
};

export default function LandingLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="bg-background text-on-surface flex flex-col min-h-dvh">
      <MarketingHeader />
      <div className="flex-1">{children}</div>
      <MarketingFooter />
    </div>
  );
}

function MarketingFooter() {
  return (
    <footer className="bg-on-surface text-on-primary">
      <div className="max-w-7xl mx-auto px-4 md:px-8 py-14 grid md:grid-cols-4 gap-10">
        <div>
          <p className="text-headline-md font-black mb-2">Piki</p>
          <p className="text-body-sm opacity-70">
            Oberá y El Dorado, Misiones · Argentina
          </p>
          <p className="text-body-sm opacity-70 mt-3 max-w-[18rem]">
            El delivery local, hecho por y para vecinos.
          </p>
        </div>
        <FooterCol
          title="Producto"
          links={[
            ["Sumá tu comercio", "/sumate-comercio"],
            ["Sumate como rider", "/sumate-rider"],
            ["Iniciar sesión", "/iniciar-sesion"],
          ]}
        />
        <FooterCol
          title="Empresa"
          links={[
            ["Sobre Piki", "/sobre"],
            ["Contacto", "/contacto"],
          ]}
        />
        <FooterCol
          title="Legales"
          links={[
            ["Términos", "/legales/terminos"],
            ["Privacidad", "/legales/privacidad"],
            ["Defensa al consumidor", "/contacto"],
          ]}
        />
      </div>
      <div className="border-t border-on-primary/10">
        <div className="max-w-7xl mx-auto px-4 md:px-8 py-6 flex flex-col md:flex-row items-center justify-between gap-3 text-label-md opacity-70">
          <p>© 2026 Piki · Hecho con ❤️ en Misiones</p>
          <div className="flex items-center gap-3">
            <a
              href="https://instagram.com/piki.obera"
              target="_blank"
              rel="noopener noreferrer"
              className="hover:opacity-100"
            >
              Instagram
            </a>
          </div>
        </div>
      </div>
    </footer>
  );
}

function FooterCol({
  title,
  links,
}: {
  title: string;
  links: [string, string][];
}) {
  return (
    <div>
      <p className="text-label-md font-bold uppercase tracking-wider opacity-70 mb-3">
        {title}
      </p>
      <ul className="space-y-2 text-body-sm">
        {links.map(([label, href]) => (
          <li key={label}>
            <Link href={href} className="hover:opacity-90 opacity-80">
              {label}
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
