import type { Metadata } from "next";
import Link from "next/link";
import { getPlatformRules, tarifaDeEnvio } from "@/lib/owner-queries";
import { formatARS } from "@/lib/utils";
import { Encabezado } from "../../_noche/encabezado";
import { Pie } from "../../_noche/pie";
import { ScrollSuave } from "../../_noche/scroll-suave";
import { MAPA } from "../../_noche/mapa";
import { Animaciones } from "../_components/animaciones";
import { Pasos } from "../_components/pasos";
import { Requisitos } from "../_components/requisitos";
import { Preguntas } from "../_components/preguntas";
import { Cierre } from "../_components/cierre";

// Ejemplos de tarifa para la landing. Salen de la misma escala que ve el
// rider en su app (platform_settings): esta página llegó a prometer "$1.200
// por entrega" cuando la base real era $3.000 — números escritos a mano acá
// quedan viejos sin que nadie lo note, y son la oferta de trabajo pública.
//
// Sólo se publica desde cuánto arranca el envío. Antes la página mostraba
// también lo que paga un viaje de 3 y de 5 km: con esos dos puntos cualquiera
// reconstruye la fórmula de la tarifa, que es interna. Es una página pública,
// sin login.
type EjemplosTarifa = {
  base: number;
};

function ejemplosDeTarifa(rules: Awaited<ReturnType<typeof getPlatformRules>>): EjemplosTarifa {
  // Por tarifaDeEnvio y no a mano: la cuenta `base + km × perKm` ignoraba el
  // escalonado, el tramo lejano, el redondeo a 50 y el piso, así que la página
  // que invita a riders anunciaba números que después no se pagaban.
  return { base: tarifaDeEnvio(rules, rules.deliveryBaseRadiusKm) };
}

export const metadata: Metadata = {
  title: { absolute: "Sumate como rider de Piki — Delivery local en Oberá" },
  description:
    "Trabajá cuando quieras repartiendo en Oberá. El envío de cada entrega es tuyo completo, vos elegís el horario, sin turnos mínimos.",
  alternates: { canonical: "/sumate-rider" },
  openGraph: {
    title: "Sumate como rider de Piki",
    description:
      "El envío de cada entrega es tuyo · Vos elegís el horario · Sin turnos mínimos",
    type: "website",
  },
};

const SIGNUP_HREF = "/registro?tipo=repartidor";

const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL ?? "https://piki.ar";

// JSON-LD JobPosting schema — Google indexa la página como oferta laboral y
// puede aparecer en Google Jobs / búsquedas locales tipo "trabajo de delivery
// en Oberá" o "en El Dorado". `datePosted` se actualiza en cada build para
// que la oferta no caduque.
const jobPostingJsonLd = {
  "@context": "https://schema.org",
  "@type": "JobPosting",
  title: "Repartidor / Rider de delivery — Piki",
  description:
    "Sumate como repartidor independiente a Piki, la plataforma local de delivery en Oberá. Trabajás cuando querés, el envío de cada entrega es tuyo completo, sin turnos mínimos.",
  identifier: {
    "@type": "PropertyValue",
    name: "Piki",
    value: "piki-rider",
  },
  datePosted: new Date().toISOString().slice(0, 10),
  validThrough: new Date(Date.now() + 1000 * 60 * 60 * 24 * 365)
    .toISOString()
    .slice(0, 10),
  employmentType: "CONTRACTOR",
  hiringOrganization: {
    "@type": "Organization",
    name: "Piki",
    sameAs: SITE_URL,
    logo: `${SITE_URL}/icon-512.png`,
  },
  jobLocation: [
    {
      "@type": "Place",
      address: {
        "@type": "PostalAddress",
        addressLocality: "Oberá",
        addressRegion: "Misiones",
        addressCountry: "AR",
      },
    },
  ],
  applicantLocationRequirements: {
    "@type": "Country",
    name: "Argentina",
  },
  directApply: true,
  url: `${SITE_URL}/sumate-rider`,
};

export default async function SumateRiderPage() {
  const tarifa = ejemplosDeTarifa(await getPlatformRules());
  return (
    <>
      <script
        type="application/ld+json"
        // eslint-disable-next-line react/no-danger
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jobPostingJsonLd) }}
      />
      <ScrollSuave />
      <Animaciones />

      <Encabezado>
        <Link href="/iniciar-sesion" className="p-nav-link">
          Iniciar sesión
        </Link>
        <Link href={SIGNUP_HREF} className="p-btn p-btn--chico">
          Sumate como rider
        </Link>
      </Encabezado>

      <main>
        <Hero tarifa={tarifa} />
        <Pasos
          titulo="Empezar es muy simple."
          pasos={[
            {
              titulo: "Te das de alta",
              texto: "Subís foto del DNI y datos del vehículo. Te aprobamos en 24-48hs.",
            },
            {
              titulo: "Ponete online",
              texto:
                "Cuando quieras trabajar, ponete disponible desde la app. Te avisamos cuando hay pedidos cerca.",
            },
            {
              titulo: "Entregás y cobrás",
              texto:
                "Retirás del comercio y llevás al cliente. Si el pedido es en efectivo, tu envío te lo quedás en el acto; si pagaron online, Piki te lo transfiere en 24-48hs.",
            },
          ]}
        />
        <PorQue />
        <Ganancias tarifa={tarifa} />
        <Requisitos
          titulo="Pocos requisitos, todo claro."
          intro="Te damos de alta, revisamos los datos y te habilitamos en 24-48 horas hábiles. Te avisamos por email apenas estés online."
          items={[
            {
              titulo: "DNI argentino",
              texto: "Una foto del frente y otra del dorso. Usado solo para verificar identidad.",
            },
            {
              titulo: "Vehículo propio",
              texto:
                "Moto, auto, bici o a pie. Si usás moto o auto pedimos foto de la licencia de conducir.",
            },
            {
              titulo: "Smartphone con internet",
              texto:
                "Para recibir pedidos, navegar y marcar las entregas. Funciona desde el navegador, no hace falta instalar nada.",
            },
            {
              titulo: "Mayor de 18 años",
              texto: "Es un requisito de los términos y condiciones de la plataforma.",
            },
          ]}
        />
        <Preguntas titulo="Antes de sumarte" items={preguntas(tarifa)} />
        <Cierre
          titulo="Listo para empezar a repartir en tu ciudad."
          texto="5 minutos de carga, te respondemos en 24-48hs. Sin compromisos, sin turnos mínimos."
          href={SIGNUP_HREF}
          accion="Sumate como rider"
        />
      </main>

      <Pie conMapa />
    </>
  );
}

/* ────────────────────────────── PRIMERA PANTALLA ────────────────────────────── */

// El mapa de Oberá de fondo, con los mismos cuatro recorridos reales del
// inicio. Se dibujan solos al entrar (CSS, con pathLength) y después una moto
// recorre el más largo en vuelta (animaciones.tsx).
const RUTAS = [MAPA.recorrido, ...MAPA.recorridosDeFondo];
const RUTA_MOTO = MAPA.recorridosDeFondo[0];

function Hero({ tarifa }: { tarifa: EjemplosTarifa }) {
  return (
    <section className="sr-hero">
      <div className="sr-mapa" aria-hidden="true">
        <svg viewBox={`0 0 ${MAPA.ancho} ${MAPA.alto}`} preserveAspectRatio="xMidYMid slice">
          <image href="/prototipo/obera-calles.svg" x="0" y="0" width={MAPA.ancho} height={MAPA.alto} />
          {RUTAS.map((d, i) => (
            <path key={i} className="sr-ruta" d={d} pathLength={1} />
          ))}
          <path className="sr-ruta-moto" d={RUTA_MOTO} />
          <circle className="sr-moto" r="9" />
        </svg>
        <div className="sr-velo" />
      </div>

      <div className="sr-hero-texto">
        <h1 className="d s-h1">
          <span className="s-linea">
            <span>Trabajá cuando quieras.</span>
          </span>
          <span className="s-linea">
            <span className="s-acento">Cobrá por viaje.</span>
          </span>
        </h1>
        <p className="s-bajada">
          Sumate a la red de repartidores de Piki. El costo de envío de cada
          entrega es tuyo completo, vos elegís el horario y trabajás por tu
          cuenta.
        </p>
        <div className="s-acciones s-entra">
          <Link href={SIGNUP_HREF} className="p-btn">
            Sumate como rider
          </Link>
          <a href="#como-funciona" className="p-btn p-btn--linea">
            Ver cómo funciona
          </a>
        </div>
        <p className="s-letra-chica s-entra">
          Sin turnos mínimos · Revisión en 24-48hs · Cualquier vehículo
        </p>
      </div>

      {/* Lo que ve el rider en la app cuando entra un pedido. */}
      <div
        className="sr-oferta"
        role="img"
        aria-label={`Ejemplo de un pedido disponible en la app del repartidor: ${formatARS(tarifa.base)}, retirar en La Burguesía y entregar a 1,2 km`}
      >
        <p className="sr-oferta-cab">
          <span className="s-punto" />
          Pedido disponible
        </p>
        <p className="d sr-oferta-monto">+{formatARS(tarifa.base)}</p>
        <dl>
          <div>
            <dt>Retirás en</dt>
            <dd>La Burguesía</dd>
          </div>
          <div>
            <dt>Entregás a</dt>
            <dd>1,2 km</dd>
          </div>
        </dl>
        <span className="sr-oferta-btn">Tomar pedido</span>
      </div>
    </section>
  );
}

/* ────────────────────────────── POR QUÉ ────────────────────────────── */

function PorQue() {
  const items = [
    {
      titulo: "El envío es tuyo, completo",
      texto:
        "Sin comisiones sobre tu envío. En los pedidos en efectivo te lo quedás en el acto; en los pagados online Piki te lo transfiere dentro de las 24-48hs de la entrega.",
    },
    {
      titulo: "Vos elegís cuándo trabajar",
      texto:
        "Sin turnos asignados ni cupos. Te ponés online cuando querés y aceptás solo los pedidos que te convienen.",
    },
    {
      titulo: "Distancias cortas, en tu ciudad",
      texto:
        "Trabajás en tu ciudad: viajes de pocos km, calles que conocés, comercios del barrio. Menos kilómetros, más vueltas.",
    },
    {
      titulo: "Cualquier vehículo sirve",
      texto:
        "Moto, auto, bici o incluso a pie para entregas cortas. No te exigimos un tipo específico de vehículo.",
    },
  ];

  return (
    <section className="s-por s-por--solo" aria-labelledby="por-titulo">
      <div className="s-por-texto">
        <h2 id="por-titulo" className="d s-h2">
          Un trabajo flexible, <span className="s-acento">cerca de tu casa.</span>
        </h2>
        <p className="s-intro">
          Piki es la app de delivery local de tu ciudad. Trabajás como
          repartidor independiente, en tu zona, sin tener que pagar de
          gasolina lo que ganás de propinas.
        </p>
        <ul className="s-items">
          {items.map((it) => (
            <li key={it.titulo}>
              <h3>{it.titulo}</h3>
              <p>{it.texto}</p>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

/* ────────────────────────────── GANANCIAS ────────────────────────────── */

function Ganancias({ tarifa }: { tarifa: EjemplosTarifa }) {
  return (
    <section className="sr-plata" aria-labelledby="plata-titulo">
      <div className="sr-plata-texto">
        <h2 id="plata-titulo" className="d sr-plata-titulo">
          Cobrás por viaje. El envío es tuyo completo.
        </h2>
        <p>
          El costo de envío depende de la distancia hasta el cliente y es todo
          tuyo: en los pedidos en efectivo te lo quedás en el acto, y en los
          pagados online Piki te lo transfiere en 24-48hs.
        </p>
      </div>
      <div className="sr-plata-monto">
        <p className="sr-plata-desde">Desde</p>
        <p className="d sr-plata-numero">{formatARS(tarifa.base)}</p>
        <p className="sr-plata-sub">por entrega, y sube con la distancia</p>
        <p className="sr-plata-nota">
          El monto exacto de cada pedido lo ves en la app antes de tomarlo.
        </p>
      </div>
    </section>
  );
}

/* ────────────────────────────── PREGUNTAS ────────────────────────────── */

function preguntas(tarifa: EjemplosTarifa): { q: string; a: React.ReactNode }[] {
  return [
    {
      q: "¿Cuándo y cómo cobro?",
      a: "Cobrás el costo de envío completo de cada entrega, sin comisiones. Si el pedido es en efectivo lo retenés en el momento, del total que cobrás en la puerta. Si el cliente pagó con Mercado Pago ya está todo abonado online, así que no cobrás nada en la puerta y te transferimos el envío: lo ves acumulado en la app y te lo pagamos aparte.",
    },
    {
      q: "¿Le tengo que rendir plata a Piki?",
      a: "No, nunca. En los pedidos en efectivo cobrás el total al cliente, te quedás con tu envío y le dejás el resto al comercio cuando pasás por el local. La comisión la arregla el comercio con Piki: vos no nos debés nada.",
    },
    {
      q: "¿Tengo que cumplir un horario?",
      a: "No. Vos ponés online tu disponibilidad desde la app cuando querés trabajar y la sacás cuando ya no podés. Sin turnos mínimos, sin cupos, sin contratos.",
    },
    {
      q: "¿Soy empleado de Piki?",
      a: "No. Trabajás como repartidor independiente, sin relación de dependencia. Sos vos quien decide cuándo trabajar y qué pedidos aceptar. Piki es solo la plataforma que te conecta con los pedidos.",
    },
    {
      q: "¿Puedo usar cualquier vehículo?",
      a: "Sí. Aceptamos moto, auto, bici y entregas a pie. Si usás moto o auto te pedimos foto de la licencia de conducir y de la patente. Bici y a pie solo necesitan el DNI.",
    },
    {
      q: "¿Cuánto puedo ganar?",
      a: `Depende de cuánto tiempo estés online y de la demanda. El envío arranca en ${formatARS(tarifa.base)} y sube con la distancia. Si estás varias horas por día podés sumar buenas ganancias semanales.`,
    },
    {
      q: "¿Quién paga las pérdidas si se rompe o pierde un pedido?",
      a: "Como rider sos responsable de que el pedido llegue en buenas condiciones. Si hay un problema con el cliente, Piki media pero el costo del pedido lo cubre quien tenga la responsabilidad según el caso. Te recomendamos llevar bolsa térmica y manejar con cuidado.",
    },
    {
      q: "¿Qué pasa si rechazo muchos pedidos?",
      a: "Podés rechazar los que no te convengan. Si el rechazo es muy alto de forma sostenida, podemos suspender tu cuenta porque afecta a clientes y comercios que esperan que el pedido salga.",
    },
    {
      q: "¿Tengo que estar todo el tiempo en el centro?",
      a: "No. La app te avisa cuando hay pedidos cerca tuyo. Podés estar en tu zona, en tu casa o donde quieras: cuando entra un pedido en el radio, te llega la notificación.",
    },
  ];
}
