import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { ScrollSuave } from "../_noche/scroll-suave";
import { Encabezado } from "../_noche/encabezado";
import { RecorridosDeFondo } from "../_noche/recorridos-de-fondo";
import { Tiendas } from "../_noche/tiendas";
import { Pie } from "../_noche/pie";
import { Recorrido } from "./_inicio/recorrido";
import { ParedDeCarteles, type Cartel } from "./_inicio/pared-de-carteles";
import { NativeHomeRedirect } from "./_inicio/native-home-redirect";
import "./_inicio/inicio.css";

export const metadata: Metadata = {
  // absolute evita que el template del root layout agregue "· Piki" de más
  title: { absolute: "Piki — Delivery local en Oberá, Misiones" },
  description:
    "Pedí comida, farmacia, súper y más de los comercios de Oberá, con repartidores de acá. Desde la web o desde la app.",
  alternates: { canonical: "/" },
};

/**
 * La home pública (piki.ar).
 *
 * Es de noche a propósito: dos tercios de los pedidos de Piki entran entre las
 * 20 y las 23, así que la escena real de quien pide es esa. El naranja de la
 * marca hace de luz (la del local, la de la moto) sobre una base casi negra
 * con tinte de tierra colorada.
 *
 * Casi todo es material de Piki y de Oberá: el mapa sale de OpenStreetMap, los
 * carteles son las portadas que subieron los comercios y la única foto de un
 * local es la que subió Jireh. La excepción es el comercio del recorrido de
 * arriba, que es inventado para no destacar a uno real por sobre los demás.
 * No hay emojis ni fotos de stock.
 */

// El rubro sale de lo que dice el propio cartel de cada comercio, no de una
// categoría genérica. El orden alterna rubros para que se vea la variedad
// desde el primer cartel, y no pone primero a ningún comercio en particular.
const CARTELES: Cartel[] = [
  { slug: "rotiseria-margarita-parrilla-oscar", img: "parrilla-oscar", nombre: "Rotisería Margarita", rubro: "Rotisería" },
  { slug: "farmacia-salud", img: "farmacia-salud", nombre: "Farmacia Salud", rubro: "Farmacia" },
  { slug: "poketo", img: "poketo", nombre: "Poketo", rubro: "Poketería y café" },
  { slug: "bruma-alfajores", img: "bruma", nombre: "Bruma", rubro: "Alfajores artesanales" },
  { slug: "san-telmo-almacen-de-comidas", img: "san-telmo", nombre: "San Telmo", rubro: "Almacén de comidas" },
  { slug: "brillex", img: "brillex", nombre: "Brillex", rubro: "Productos de limpieza" },
  { slug: "su-sabor", img: "su-sabor", nombre: "Su'Sabor", rubro: "Milanesas y más" },
  { slug: "dolce-pasteleria", img: "dolce", nombre: "Dolce", rubro: "Pastelería" },
  { slug: "la-reina-club-otc", img: "la-reina", nombre: "La Reina", rubro: "Hamburguesas y parrilla" },
  { slug: "local-cafeteria", img: "local-cafeteria", nombre: "Local", rubro: "Café y bar" },
  { slug: "friar-mayorista", img: "friar", nombre: "Friar", rubro: "Carnes" },
  { slug: "sabor-magico", img: "sabor-magico", nombre: "Sabor Mágico", rubro: "Empanadas" },
];

export default function Inicio() {
  return (
    <>
      {/* En la app nativa redirige al catálogo (/inicio); en web no hace nada */}
      <NativeHomeRedirect />
      <ScrollSuave />

      {/* "Iniciar sesión" va acá y no sólo en el pie: los comercios y los
          repartidores entran a su panel desde esta página. */}
      <Encabezado>
        <Link href="/sumate-comercio" className="p-nav-link">
          Comercios
        </Link>
        <Link href="/sumate-rider" className="p-nav-link">
          Repartidores
        </Link>
        <Link href="/iniciar-sesion" className="p-nav-link">
          Iniciar sesión
        </Link>
        <Link href="/inicio" className="p-btn p-btn--chico">
          Pedir ahora
        </Link>
      </Encabezado>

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
              src="/noche/jireh-frente.webp"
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
            <Tiendas />
          </div>
        </section>
      </main>

      <Pie conMapa />
    </>
  );
}
