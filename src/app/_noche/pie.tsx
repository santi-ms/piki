import Link from "next/link";

// Los mismos links que el pie del sitio anterior: nada de lo que se podía
// encontrar ahí (los legales, defensa al consumidor, el Instagram) desaparece
// al cambiar de diseño.
const COLUMNAS: { titulo: string; links: [string, string][] }[] = [
  {
    titulo: "Sumate",
    links: [
      ["Sumá tu comercio", "/sumate-comercio"],
      ["Sumate como rider", "/sumate-rider"],
      ["Iniciar sesión", "/iniciar-sesion"],
    ],
  },
  {
    titulo: "Piki",
    links: [
      ["Sobre Piki", "/sobre"],
      ["Contacto", "/contacto"],
    ],
  },
  {
    titulo: "Legales",
    links: [
      ["Términos", "/legales/terminos"],
      ["Privacidad", "/legales/privacidad"],
      ["Defensa al consumidor", "/contacto"],
    ],
  },
];

/**
 * Pie del diseño nuevo. `conMapa` agrega la atribución de OpenStreetMap, que
 * la licencia (ODbL) pide en toda página que muestre el mapa.
 */
export function Pie({ conMapa = false }: { conMapa?: boolean }) {
  return (
    <footer className="p-pie">
      <div className="p-pie-marca">
        <span className="p-logo">piki</span>
        <p>El delivery local de Oberá, Misiones.</p>
      </div>
      <nav className="p-pie-columnas" aria-label="Pie de página">
        {COLUMNAS.map((c) => (
          <div key={c.titulo}>
            <p className="p-pie-titulo">{c.titulo}</p>
            <ul>
              {c.links.map(([texto, href]) => (
                <li key={texto}>
                  <Link href={href}>{texto}</Link>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </nav>
      <div className="p-pie-base">
        <span>© 2026 Piki</span>
        <a href="https://instagram.com/piki.obera" target="_blank" rel="noopener noreferrer">
          Instagram
        </a>
        {conMapa && <span className="p-osm">Mapa: © colaboradores de OpenStreetMap</span>}
      </div>
    </footer>
  );
}
