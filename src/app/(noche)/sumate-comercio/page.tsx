import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { getCities } from "@/lib/queries";
import { Encabezado } from "../../_noche/encabezado";
import { Pie } from "../../_noche/pie";
import { ScrollSuave } from "../../_noche/scroll-suave";
import { RecorridosDeFondo } from "../../_noche/recorridos-de-fondo";
import { Animaciones } from "../_components/animaciones";
import { Pasos } from "../_components/pasos";
import { Requisitos } from "../_components/requisitos";
import { Preguntas } from "../_components/preguntas";
import { Cierre } from "../_components/cierre";

// Se arma en cada visita y no al compilar: lee las ciudades de la base, y si
// la base está caída o restringida al desplegar, el build entero fallaba (y
// con él cualquier cambio urgente, como el aviso de mantenimiento).
export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: { absolute: "Sumá tu comercio a Piki — Delivery local en Oberá" },
  description:
    "Vendé más con el delivery local de tu ciudad. 0% de comisión: cobrás el precio que cargás. Cobrás directo en Mercado Pago. Sin alta mínima ni permanencia.",
  alternates: { canonical: "/sumate-comercio" },
  openGraph: {
    title: "Sumá tu comercio a Piki",
    description:
      "0% de comisión · Cobrás el precio que cargás · Sin permanencia",
    type: "website",
  },
};

const SIGNUP_HREF = "/registro?tipo=comercio";

const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL ?? "https://piki.ar";

// JSON-LD Service schema — describe el "producto" que ofrecemos a los
// comercios: ser parte de la plataforma de delivery. Útil para SEO en
// búsquedas tipo "delivery para mi local en Oberá" o "alta comercio Piki".
const serviceJsonLd = {
  "@context": "https://schema.org",
  "@type": "Service",
  name: "Piki para comercios",
  serviceType: "Plataforma de delivery local",
  description:
    "Sumá tu comercio a Piki, la app de delivery local de Oberá. Estamos abriendo en El Dorado. 0% de comisión: cobrás el precio que cargás. Cobrás directo en Mercado Pago, sin alta ni permanencia.",
  provider: {
    "@type": "Organization",
    name: "Piki",
    sameAs: SITE_URL,
    logo: `${SITE_URL}/icon-512.png`,
  },
  // Ciudades donde operamos hoy. Sumar acá cuando lancemos una nueva.
  areaServed: [
    {
      "@type": "City",
      name: "Oberá",
      address: {
        "@type": "PostalAddress",
        addressRegion: "Misiones",
        addressCountry: "AR",
      },
    },
  ],
  offers: {
    "@type": "Offer",
    // Es el número que Google lee como dato duro de cuánto cobrás: tiene que
    // decir lo mismo que la página visible. Antes decía 8 mientras la página
    // decía 10; hoy los comercios nuevos no pagan comisión.
    price: "0",
    priceCurrency: "ARS",
    priceSpecification: {
      "@type": "UnitPriceSpecification",
      priceType: "https://schema.org/Commission",
      unitText: "porcentaje del subtotal",
    },
    description:
      "Sin comisión por pedido: el comercio cobra el precio que carga. Sin alta ni mantenimiento.",
    url: `${SITE_URL}/sumate-comercio`,
  },
  url: `${SITE_URL}/sumate-comercio`,
};

// La franja "0% los primeros X días" se apagó cuando los comercios nuevos
// pasaron a no pagar comisión: con 0% de base ya no hay nada que bonificar, y
// "0% por 30 días" se leería como que el 0% es temporal. El código queda por si
// se vuelve a usar; con esto en true reaparece la franja de las ciudades que
// tengan promo cargada en la base.
const MOSTRAR_PROMO_DE_LANZAMIENTO = false;

export default async function SumateComercioPage() {
  // Ciudades que abren con la comisión bonificada. Entran las que todavía no
  // se lanzaron (la promo les arranca el día del lanzamiento) y las que la
  // tienen corriendo: en las dos, el que se registra hoy la aprovecha. Cuando
  // se vence, la ciudad sale sola de la lista y la franja desaparece.
  //
  // Los números se validan en vez de darse por buenos: la lista de ciudades va
  // cacheada una hora, así que justo después de un deploy puede venir una
  // entrada vieja sin estas columnas. Sin este control, la franja anunciaba
  // "0% por undefined días" hasta que el caché se renovara.
  const ahora = new Date();
  const conPromo = (await getCities())
    .filter((c) => {
      if (!MOSTRAR_PROMO_DE_LANZAMIENTO) return false;
      if (c.launch_commission_rate == null) return false;
      if (!Number.isFinite(Number(c.launch_commission_rate))) return false;
      if (!Number.isFinite(Number(c.launch_commission_days))) return false;
      if (!c.launch_commission_until) return true; // todavía no se lanzó
      return new Date(c.launch_commission_until) > ahora;
    })
    // La ciudad que se sumó más recientemente va primero: es la que estamos
    // anunciando ahora, y la que el comerciante que llega por ese anuncio
    // espera leer al principio. getCities() ordena por nombre, que para esto
    // dejaba la novedad escondida atrás de la que se abrió hace meses.
    .sort(
      (a, b) =>
        new Date(b.created_at).getTime() - new Date(a.created_at).getTime(),
    );

  return (
    <>
      <script
        type="application/ld+json"
        // eslint-disable-next-line react/no-danger
        dangerouslySetInnerHTML={{ __html: JSON.stringify(serviceJsonLd) }}
      />
      <ScrollSuave />
      <Animaciones />

      <Encabezado>
        <Link href="/iniciar-sesion" className="p-nav-link">
          Iniciar sesión
        </Link>
        <Link href={SIGNUP_HREF} className="p-btn p-btn--chico">
          Sumá tu comercio
        </Link>
      </Encabezado>

      <main>
        <Hero />
        <PromoDeLanzamiento ciudades={conPromo} />
        <Pasos
          titulo="Empezar es muy simple."
          pasos={[
            {
              titulo: "Te das de alta",
              texto:
                "Cargás datos básicos del local y foto del DNI. CUIT opcional. Te aprobamos en 24-48hs.",
            },
            {
              titulo: "Subís tu menú",
              texto:
                "Productos, precios, fotos y horarios. Vos manejás todo desde tu panel.",
            },
            {
              titulo: "Te llegan pedidos",
              texto:
                "Aceptás, preparás y un rider local pasa a retirar. Si el cliente pagó online, la plata ya está en tu Mercado Pago; si es en efectivo, el rider te la rinde al volver de entregar.",
            },
          ]}
        />
        <Comision />
        <PorQue />
        <Requisitos
          titulo="5 minutos y estos datos."
          intro="Te damos de alta, revisamos los datos y te activamos en 24-48 horas hábiles. Te avisamos por email apenas estés online."
          items={[
            {
              titulo: "CUIT o CUIL (si tenés)",
              texto:
                "Si ya estás inscripto en AFIP ingresalo. Si no, podés dejarlo vacío: no es un requisito para empezar.",
            },
            {
              titulo: "DNI del responsable",
              texto:
                "Una foto clara del frente. Lo usamos para verificar la identidad antes de activar el comercio.",
            },
            {
              titulo: "Ubicación del local",
              texto:
                "Calle, número y un pin en el mapa para que los riders sepan exactamente dónde retirar.",
            },
            {
              titulo: "Cuenta de Mercado Pago",
              texto:
                "La conectás desde tu panel en un clic. Es el único método de pago disponible en esta primera etapa.",
            },
          ]}
        />
        <Preguntas titulo="Preguntas frecuentes" items={PREGUNTAS} />
        <Cierre
          titulo="Listo para vender más en tu ciudad."
          texto="5 minutos de carga, te damos respuesta en 24-48hs. Sin alta, sin permanencia."
          href={SIGNUP_HREF}
          accion="Sumá tu comercio"
        />
      </main>

      <Pie conMapa />
    </>
  );
}

/* ────────────────────────────── PRIMERA PANTALLA ────────────────────────────── */

// La foto y el pedido son de La Burguesía, el mismo local inventado del
// inicio: así ningún comercio real queda como la cara de Piki. El pedido
// muestra lo que ve el comercio en su panel: sus precios, tal como los cargó.
function Hero() {
  return (
    <section className="sc-hero">
      <div className="sc-hero-texto">
        <h1 className="d s-h1">
          <span className="s-linea">
            <span>Más pedidos.</span>
          </span>
          <span className="s-linea">
            <span className="s-acento">Cero comisión.</span>
          </span>
        </h1>
        <p className="s-bajada">
          El delivery local de tu ciudad. Sumá tu comercio y cobrá el precio
          que cargás, sin pagar comisión por pedido.
        </p>
        <div className="s-acciones s-entra">
          <Link href={SIGNUP_HREF} className="p-btn">
            Sumá tu comercio
          </Link>
          <a href="#como-funciona" className="p-btn p-btn--linea">
            Ver cómo funciona
          </a>
        </div>
        <p className="s-letra-chica s-entra">
          5 minutos de carga · Revisión en 24-48hs · Sin permanencia
        </p>
      </div>

      <figure className="sc-hero-foto">
        <div className="sc-hero-marco">
          <Image
            src="/noche/la-burguesia-frente.webp"
            alt="Entrada de La Burguesía de noche, con la luz del local prendida"
            width={1086}
            height={1448}
            priority
            sizes="(min-width: 1024px) 40vw, 92vw"
          />
        </div>
        <div
          className="sc-aviso"
          role="img"
          aria-label="Ejemplo de un pedido nuevo en el panel del comercio: dos Completas y unas papas grandes, 19.500 pesos"
        >
          <p className="sc-aviso-cab">
            <span className="s-punto" />
            Pedido nuevo
          </p>
          <ul>
            <li>
              <span>2 × Completa</span>
              <span>$15.000</span>
            </li>
            <li>
              <span>1 × Papas grandes</span>
              <span>$4.500</span>
            </li>
          </ul>
          <p className="sc-aviso-total">
            <span>Cobrás</span>
            <strong>$19.500</strong>
          </p>
        </div>
        <figcaption>La Burguesía es un local de ejemplo.</figcaption>
      </figure>
    </section>
  );
}

/* ─────────────────── PROMO DE LANZAMIENTO POR CIUDAD ─────────────────── */

// Hoy apagada (ver MOSTRAR_PROMO_DE_LANZAMIENTO). Cuando la comisión de base
// era del 10%, esta franja iba ANTES que el resto de la página: el comercio
// llega acá después de que le prometimos 0% por WhatsApp, y si lo primero que
// leía era 10% pensaba que le vendimos humo.
//
// Sale de la base y no está escrita a mano: cuando la promo de una ciudad se
// vence, esa ciudad desaparece de acá sola.
type CiudadConPromo = {
  name: string;
  launch_commission_rate: string | number | null;
  launch_commission_days: number;
};

function PromoDeLanzamiento({ ciudades }: { ciudades: CiudadConPromo[] }) {
  if (ciudades.length === 0) return null;

  // Se agrupa por tasa y duración para no prometer un número que no le
  // corresponde a alguna de las ciudades si alguna vez difieren.
  const grupos = new Map<string, { rate: number; dias: number; nombres: string[] }>();
  for (const c of ciudades) {
    const rate = Number(c.launch_commission_rate ?? 0);
    const clave = `${rate}-${c.launch_commission_days}`;
    const g = grupos.get(clave) ?? { rate, dias: c.launch_commission_days, nombres: [] };
    g.nombres.push(c.name);
    grupos.set(clave, g);
  }

  return (
    <section className="sc-promo">
      {[...grupos.values()].map((g) => (
        <div key={`${g.rate}-${g.dias}`} className="sc-promo-fila">
          <p className="d sc-promo-tasa">{g.rate}%</p>
          <div>
            <p className="sc-promo-titulo">Estamos por abrir en {enumerar(g.nombres)}</p>
            <p>
              Si tu comercio es de{" "}
              {g.nombres.length > 1 ? "alguna de esas ciudades" : "ahí"}, no
              pagás comisión durante los primeros {g.dias} días desde que
              abrimos. Los días se cuentan desde el lanzamiento, así que
              registrarte ahora no te gasta ninguno.
            </p>
          </div>
        </div>
      ))}
    </section>
  );
}

function enumerar(nombres: string[]): string {
  if (nombres.length === 1) return nombres[0];
  return `${nombres.slice(0, -1).join(", ")} y ${nombres[nombres.length - 1]}`;
}

/* ────────────────────────────── COMISIÓN ────────────────────────────── */

// La sección naranja, como en el inicio. El ejemplo va como un comprobante y
// no como un párrafo: es una cuenta, y una cuenta se lee mejor en columnas.
// Sólo muestra el lado del comercio (lo que carga y lo que le llega).
function Comision() {
  return (
    <section className="sc-cero" aria-labelledby="cero-titulo">
      <div className="sc-cero-texto">
        <h2 id="cero-titulo" className="d sc-cero-titulo">
          0% de comisión.
        </h2>
        <p>
          Sin alta, sin permanencia, sin gastos de mantenimiento. Cobrás el
          precio que cargaste en cada pedido.
        </p>
      </div>
      <div className="s-recibo">
        <p className="s-recibo-fila s-recibo-cab">Ejemplo</p>
        <p className="s-recibo-fila">
          <span>Precio que cargás</span>
          <span>$10.000</span>
        </p>
        <p className="s-recibo-fila">
          <span>Comisión de Piki</span>
          <span>$0</span>
        </p>
        <p className="s-recibo-fila s-recibo-total">
          <span>Se acredita en tu Mercado Pago</span>
          <strong>$10.000</strong>
        </p>
        <p className="s-recibo-fila s-recibo-nota">
          Mercado Pago descuenta aparte su costo de cobro. Si el pedido es en
          efectivo, cobrás igual los $10.000 y lo que le corresponde a Piki se
          descuenta solo de tu próximo pedido con Mercado Pago.
        </p>
      </div>
    </section>
  );
}

/* ────────────────────────────── POR QUÉ ────────────────────────────── */

function PorQue() {
  const items = [
    {
      titulo: "Cobrás directo en tu cuenta de MP",
      texto:
        "Los pedidos con Mercado Pago se acreditan solos, con el precio completo de tus productos. Los de efectivo te los rinde el rider al volver de entregar: te deja el total menos su envío, con tu parte del pedido completa.",
    },
    {
      titulo: "Riders locales, no de Uber",
      texto:
        "Trabajamos con repartidores locales que se mueven por barrios que conocen. Las entregas llegan más rápido y en mejor estado.",
    },
    {
      titulo: "Sin permanencia ni alta mínima",
      texto:
        "Si no funciona para tu local, te das de baja cuando quieras. No te ata ningún contrato ni te cobramos por estar en la plataforma.",
    },
  ];

  return (
    <section className="s-por" aria-labelledby="por-titulo">
      <div className="s-por-texto">
        <h2 id="por-titulo" className="d s-h2">
          Una alternativa <span className="s-acento">local y justa.</span>
        </h2>
        <p className="s-intro">
          Piki es la app de delivery local de tu ciudad: sin comisión, el
          dinero llega directo a tu Mercado Pago en cuanto entra el pedido, y
          soporte humano real.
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
      <div className="s-por-mapa">
        <RecorridosDeFondo />
      </div>
    </section>
  );
}

/* ────────────────────────────── PREGUNTAS ────────────────────────────── */

const PREGUNTAS: { q: string; a: React.ReactNode }[] = [
  {
    q: "¿Qué pasa después de mandar la solicitud?",
    a: "Revisamos los datos en 24-48 horas hábiles. Te avisamos por email apenas el comercio queda activo y visible para los clientes. Mientras tanto podés ir cargando productos y fotos en tu panel.",
  },
  {
    q: "¿Cuánto cobran de comisión?",
    a: "Ninguna. Cobrás el precio que cargás, sin alta ni mantenimiento mensual. Si algún día cambiara cómo cobramos, te avisamos con un mes de anticipación.",
  },
  {
    q: "¿Cuándo cobro lo que vendo?",
    a: "Con Mercado Pago, en cuanto el cliente paga: se acredita en tu cuenta con el precio completo de tus productos (Mercado Pago descuenta su propio costo de cobro). Si el pedido es en efectivo, el rider le cobra el total al cliente y te lo rinde al volver de entregar, menos su costo de envío: tu parte del pedido te llega completa. Lo que le corresponde a Piki te queda pendiente y lo descontamos solo de tus próximos pedidos con Mercado Pago; el saldo lo ves siempre en tu panel.",
  },
  {
    q: "¿Tengo que tener delivery propio?",
    a: "No. La red de riders de Piki retira el pedido de tu local y se lo lleva al cliente. Y si alguna vez no hay ninguno disponible, podés mandar tu propio repartidor desde el panel: cargás cuánto te cobra y te lo reembolsamos.",
  },
  {
    q: "¿Puedo tener mi local en otra app y también en Piki?",
    a: "Sí. Piki no exige exclusividad. Podés sumarte y seguir vendiendo por otros canales.",
  },
  {
    q: "¿Hay permanencia o contrato a largo plazo?",
    a: "No. Te das de baja cuando quieras desde el panel o escribiéndonos a soporte. No te cobramos por estar en la plataforma.",
  },
  {
    q: "¿Aceptan locales que recién empiezan o sin local físico?",
    a: "Sí, evaluamos caso por caso. Pedimos CUIT y DNI del responsable como base. Si no tenés local físico (cocina cerrada o emprendimiento desde casa), contanos por contacto antes de cargar.",
  },
  {
    q: "¿Quién paga el envío al cliente?",
    a: "El cliente, siempre. Si paga online, el envío va incluido en el pago y Piki se lo transfiere al rider; si paga en efectivo, va dentro del total que abona al recibir y el rider lo retiene al rendirte el resto. Es independiente de lo que vos cobrás por tus productos. Si la entrega la hacés con tu propio repartidor, nos avisás cuánto te cobra y te lo reembolsamos.",
  },
];
