import Link from "next/link";
import { bricolage } from "../_noche/fuente";
import "../_noche/dia.css";

/**
 * Registro, inicio de sesión y recuperar contraseña, con la versión de día
 * del diseño del sitio (ver _noche/dia.css): el fondo claro de la app, que es
 * donde también se abren, y la letra y el naranja de las páginas públicas.
 */
export default function AuthLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className={`${bricolage.variable} dia min-h-dvh flex flex-col bg-background`}>
      <header className="px-5 md:px-8 pb-2 pt-safe-4">
        <Link href="/" className="dia-logo" aria-label="Piki, inicio">
          piki
        </Link>
      </header>
      <main className="flex-1 flex items-start md:items-center justify-center px-5 pt-6 pb-12 md:py-12">
        <div className="w-full max-w-md animate-fade-up">{children}</div>
      </main>
    </div>
  );
}
