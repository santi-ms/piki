import Image from "next/image";
import Link from "next/link";
import { ScrollSuave } from "./_components/scroll-suave";
import { Recorrido } from "./_components/recorrido";
import { ParedDeCarteles, type Cartel } from "./_components/pared-de-carteles";
import { RecorridosDeFondo } from "./_components/recorridos-de-fondo";

/**
 * Prototipo de la home pública, para comparar con la actual (/).
 *
 * Es de noche a propósito: dos tercios de los pedidos de Piki entran entre las
 * 20 y las 23, así que la escena real de quien pide es esa. El naranja de la
 * marca hace de luz (la del local, la de la moto) sobre una base casi negra
 * con tinte de tierra colorada.
 *
 * Todo lo que se ve es material de Piki y de Oberá: el mapa sale de
 * OpenStreetMap, los carteles son las portadas que subieron los comercios y la
 * única foto de un local es la que subió Jireh. No hay emojis ni fotos de stock.
 */

// El rubro sale de lo que dice el propio cartel de cada comercio, no de una
// categoría genérica.
const CARTELES: Cartel[] = [
  { slug: "la-reina-club-otc", img: "la-reina", nombre: "La Reina", rubro: "Hamburguesas y parrilla" },
  { slug: "san-telmo-almacen-de-comidas", img: "san-telmo", nombre: "San Telmo", rubro: "Almacén de comidas" },
  { slug: "su-sabor", img: "su-sabor", nombre: "Su'Sabor", rubro: "Milanesas y más" },
  { slug: "rotiseria-margarita-parrilla-oscar", img: "parrilla-oscar", nombre: "Rotisería Margarita", rubro: "Rotisería" },
  { slug: "local-cafeteria", img: "local-cafeteria", nombre: "Local", rubro: "Café y bar" },
  { slug: "poketo", img: "poketo", nombre: "Poketo", rubro: "Poketería y café" },
  { slug: "sabor-magico", img: "sabor-magico", nombre: "Sabor Mágico", rubro: "Empanadas" },
  { slug: "farmacia-salud", img: "farmacia-salud", nombre: "Farmacia Salud", rubro: "Farmacia" },
  { slug: "dolce-pasteleria", img: "dolce", nombre: "Dolce", rubro: "Pastelería" },
  { slug: "bruma-alfajores", img: "bruma", nombre: "Bruma", rubro: "Alfajores artesanales" },
  { slug: "friar-mayorista", img: "friar", nombre: "Friar", rubro: "Carnes" },
  { slug: "brillex", img: "brillex", nombre: "Brillex", rubro: "Productos de limpieza" },
];

const APP_STORE = "https://apps.apple.com/ar/app/piki-delivery-argentina/id6792893418";
const PLAY_STORE = "https://play.google.com/store/apps/details?id=ar.piki.app";

export default function PrototipoInicio() {
  return (
    <>
      <ScrollSuave />

      <header className="p-header">
        <Link href="/prototipo" className="p-logo" aria-label="Piki, inicio">
          piki
        </Link>
        <nav className="p-nav" aria-label="Principal">
          <Link href="/sumate-comercio" className="p-nav-link">
            Comercios
          </Link>
          <Link href="/sumate-rider" className="p-nav-link">
            Repartidores
          </Link>
          <Link href="/inicio" className="p-btn p-btn--chico">
            Pedir ahora
          </Link>
        </nav>
      </header>

      <main>
        <Recorrido />

        <ParedDeCarteles carteles={CARTELES}>
          <h2 className="d pc-titulo">Los de siempre, ahora en tu celular.</h2>
          <p className="pc-bajada">
            Más de 20 comercios de Oberá ya reciben pedidos por Piki.
          </p>
          <Link href="/inicio" className="p-enlace">
            Ver todos los comercios
          </Link>
        </ParedDeCarteles>

        <section className="cm" aria-labelledby="cm-titulo">
          <div className="cm-texto">
            <h2 id="cm-titulo" className="d cm-titulo">
              0% de comisión.
            </h2>
            <p className="cm-bajada">
              Cargás tus productos con tu precio y cobrás ese precio. Sin alta,
              sin mensualidad, sin permanencia.
            </p>
            <Link href="/sumate-comercio" className="p-btn p-btn--noche">
              Sumá tu comercio
            </Link>
          </div>
          <figure className="cm-foto">
            <Image
              src="/prototipo/jireh-frente.webp"
              alt="Frente de Jireh, el arte del sabor, en Oberá"
              width={900}
              height={1200}
              sizes="(min-width: 1024px) 34vw, 90vw"
            />
            <figcaption>Jireh, el arte del sabor. Oberá.</figcaption>
          </figure>
        </section>

        <section className="rp" aria-labelledby="rp-titulo">
          <div className="rp-texto">
            <h2 id="rp-titulo" className="d rp-titulo">
              Repartí por tu ciudad, cuando te queda bien.
            </h2>
            <p>
              Te conectás cuando querés, sin turnos mínimos. Antes de aceptar
              cada pedido ves cuánto cobrás y adónde va.
            </p>
            <Link href="/sumate-rider" className="p-btn">
              Quiero repartir
            </Link>
          </div>
          <div className="rp-mapa">
            <RecorridosDeFondo />
          </div>
        </section>

        <section className="fn" aria-labelledby="fn-titulo">
          <h2 id="fn-titulo" className="d fn-titulo">
            ¿Qué pedimos hoy?
          </h2>
          <div className="fn-acciones">
            <Link href="/inicio" className="p-btn">
              Pedir ahora
            </Link>
            <a href={APP_STORE} className="p-btn p-btn--linea">
              Bajala para iPhone
            </a>
            <a href={PLAY_STORE} className="p-btn p-btn--linea">
              Bajala para Android
            </a>
          </div>
        </section>
      </main>

      <footer className="p-pie">
        <span className="p-logo">piki</span>
        <span>Hecho en Oberá, Misiones.</span>
        <nav aria-label="Legales" className="p-pie-nav">
          <Link href="/legales/terminos">Términos</Link>
          <Link href="/legales/privacidad">Privacidad</Link>
          <Link href="/contacto">Contacto</Link>
        </nav>
        {/* Atribución obligatoria de la licencia de OpenStreetMap (ODbL). */}
        <span className="p-osm">Mapa: © colaboradores de OpenStreetMap</span>
      </footer>
    </>
  );
}
