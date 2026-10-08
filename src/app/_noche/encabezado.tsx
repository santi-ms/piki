import Link from "next/link";

/**
 * Encabezado del diseño nuevo: la marca a la izquierda y lo que pase cada
 * página a la derecha. Va encima de la primera pantalla y se va con el scroll
 * (ver .p-header en noche.css).
 */
export function Encabezado({
  inicio = "/",
  children,
}: {
  inicio?: string;
  children: React.ReactNode;
}) {
  return (
    <header className="p-header">
      <Link href={inicio} className="p-logo" aria-label="Piki, inicio">
        piki
      </Link>
      <nav className="p-nav" aria-label="Principal">
        {children}
      </nav>
    </header>
  );
}
