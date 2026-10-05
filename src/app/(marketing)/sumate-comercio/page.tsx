import type { Metadata } from "next";
import Link from "next/link";
import {
  Store,
  Bike,
  ChevronRight,
  Wallet,
  Receipt,
  MapPin,
  Mail,
} from "@/components/icons";
import { Reveal } from "../_components/reveal";
import { getCities } from "@/lib/queries";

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
    <main>
      <script
        type="application/ld+json"
        // eslint-disable-next-line react/no-danger
        dangerouslySetInnerHTML={{ __html: JSON.stringify(serviceJsonLd) }}
      />
      <Hero />
      <PromoDeLanzamiento ciudades={conPromo} />
      <Numbers />
      <HowItWorks />
      <WhyPiki />
      <Commission />
      <Requirements />
      <FAQ />
      <FinalCTA />
    </main>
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
    <section className="max-w-7xl mx-auto px-4 md:px-8 -mt-8 md:-mt-14 mb-14 md:mb-20">
      <div className="rounded-3xl border border-primary/30 bg-primary-container/25 px-5 py-6 md:px-9 md:py-8 space-y-5">
        {[...grupos.values()].map((g) => (
          <div
            key={`${g.rate}-${g.dias}`}
            className="flex flex-col md:flex-row md:items-center gap-3 md:gap-7"
          >
            <p className="text-[38px] md:text-[52px] leading-none font-black text-primary shrink-0">
              {g.rate}%
            </p>
            <div>
              <p className="text-body-lg font-bold text-on-surface">
                Estamos por abrir en {enumerar(g.nombres)}
              </p>
              <p className="text-body-sm text-on-surface-variant mt-1 max-w-2xl">
                Si tu comercio es de {g.nombres.length > 1 ? "alguna de esas ciudades" : "ahí"},
                no pagás comisión durante los primeros {g.dias} días desde que
                abrimos. Los días se cuentan desde el lanzamiento, así que
                registrarte ahora no te gasta ninguno.
              </p>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}

function enumerar(nombres: string[]): string {
  if (nombres.length === 1) return nombres[0];
  return `${nombres.slice(0, -1).join(", ")} y ${nombres[nombres.length - 1]}`;
}

/* ────────────────────────────── HERO ────────────────────────────── */

function Hero() {
  return (
    <section className="relative overflow-hidden">
      <div aria-hidden className="absolute inset-0 -z-10">
        <div className="absolute inset-0 bg-gradient-to-br from-primary-container/15 via-background to-background" />
        <div className="absolute -top-40 -right-40 size-[680px] rounded-full bg-primary/12 blur-3xl" />
        <div className="absolute top-1/3 -left-40 size-[480px] rounded-full bg-primary-container/20 blur-3xl" />
      </div>

      <div className="max-w-7xl mx-auto px-4 md:px-8 pt-12 md:pt-20 pb-16 md:pb-24 grid md:grid-cols-2 gap-12 items-center">
        <div>
          <Reveal>
            <p className="inline-flex items-center gap-1.5 text-label-md font-bold uppercase tracking-wider text-primary mb-3 bg-primary-container/30 px-3 py-1 rounded-full">
              <Store className="size-3.5" />
              Para comercios locales
            </p>
          </Reveal>
          <Reveal delay={80}>
            <h1 className="text-[40px] md:text-[60px] font-black leading-[1.05] tracking-tight text-on-surface">
              Más pedidos.{" "}
              <span className="text-primary">Cero comisión.</span>
            </h1>
          </Reveal>
          <Reveal delay={160}>
            <p className="mt-5 text-body-lg text-on-surface-variant max-w-md">
              El delivery local de tu ciudad. Sumá tu comercio y cobrá el
              precio que cargás, sin pagar comisión por pedido.
            </p>
          </Reveal>
          <Reveal delay={240}>
            <div className="mt-8 flex flex-col sm:flex-row gap-3">
              <Link
                href={SIGNUP_HREF}
                className="inline-flex items-center justify-center gap-2 bg-primary text-on-primary font-bold px-6 py-4 rounded-full text-body-md hover:opacity-95 shadow-floating"
              >
                Sumá tu comercio
                <ChevronRight className="size-4" />
              </Link>
              <a
                href="#como-funciona"
                className="inline-flex items-center justify-center gap-2 bg-surface-container-lowest border border-outline-variant/60 text-on-surface font-bold px-6 py-4 rounded-full text-body-md hover:bg-surface-container"
              >
                Ver cómo funciona
              </a>
            </div>
          </Reveal>
          <Reveal delay={320}>
            <p className="mt-6 text-body-sm text-on-surface-variant">
              5 minutos de carga · Revisión en 24-48hs · Sin permanencia
            </p>
          </Reveal>
        </div>

        <Reveal delay={120} className="flex justify-center md:justify-end">
          <DashboardMockup />
        </Reveal>
      </div>
    </section>
  );
}

function DashboardMockup() {
  return (
    <div className="relative max-w-md mx-auto w-full">
      <div className="bg-surface-container-lowest rounded-3xl p-5 shadow-floating border border-outline-variant/40 rotate-1">
        <div className="flex items-center justify-between mb-4">
          <div>
            <p className="text-label-md text-on-surface-variant">
              Panel del comercio
            </p>
            <p className="text-headline-md font-bold">La Esquina Pizzería</p>
          </div>
          <div className="bg-success-container text-on-success-container text-label-md font-bold px-3 py-1 rounded-full flex items-center gap-1.5">
            <span className="size-2 rounded-full bg-success" />
            Abierto
          </div>
        </div>
        <div className="grid grid-cols-2 gap-2 mb-4">
          <div className="bg-surface-container-low rounded-xl p-3">
            <p className="text-label-md text-on-surface-variant">Pedidos hoy</p>
            <p className="text-headline-md font-black">24</p>
          </div>
          <div className="bg-primary text-on-primary rounded-xl p-3">
            <p className="text-label-md opacity-90">Activos</p>
            <p className="text-headline-md font-black">3</p>
          </div>
          <div className="bg-surface-container-low rounded-xl p-3">
            <p className="text-label-md text-on-surface-variant">Recaudado</p>
            <p className="text-headline-md font-black">$184k</p>
          </div>
          <div className="bg-tertiary-container/30 rounded-xl p-3">
            <p className="text-label-md text-on-surface-variant">
              Comisión
            </p>
            <p className="text-headline-md font-black text-tertiary">0%</p>
          </div>
        </div>
        <div className="bg-surface-container-low rounded-xl p-3">
          <p className="text-label-md font-bold mb-2">Pedido nuevo</p>
          <div className="flex items-center justify-between">
            <p className="text-body-sm">
              <span className="text-primary font-bold">×2</span> Muzzarella ·{" "}
              <span className="text-primary font-bold">×1</span> Coca 1.5L
            </p>
            <span className="text-body-sm font-bold text-primary">$11.300</span>
          </div>
        </div>
      </div>
      <div className="absolute -top-4 -right-4 bg-on-surface text-on-primary px-4 py-3 rounded-2xl shadow-floating max-w-[200px] -rotate-3">
        <p className="text-label-md opacity-70">🔔 Pedido nuevo</p>
        <p className="text-body-sm font-bold">+$10.396 para vos</p>
      </div>
    </div>
  );
}

/* ────────────────────────────── NUMBERS ────────────────────────────── */

function Numbers() {
  const stats = [
    { v: "0%", l: "Comisión por pedido" },
    { v: "$0", l: "Costo de alta" },
    { v: "30 min", l: "Tiempo medio de entrega" },
    { v: "24-48h", l: "Revisión de tu solicitud" },
  ];
  return (
    <section className="border-y border-outline-variant/40 bg-surface-container-low/60">
      <div className="max-w-7xl mx-auto px-4 md:px-8 py-10 grid grid-cols-2 md:grid-cols-4 gap-6">
        {stats.map((s, i) => (
          <Reveal key={s.l} delay={i * 60}>
            <div>
              <p className="text-headline-lg md:text-headline-xl font-black text-primary">
                {s.v}
              </p>
              <p className="text-body-sm text-on-surface-variant">{s.l}</p>
            </div>
          </Reveal>
        ))}
      </div>
    </section>
  );
}

/* ────────────────────────────── HOW IT WORKS ────────────────────────────── */

function HowItWorks() {
  const steps = [
    {
      n: "01",
      title: "Te das de alta",
      desc: "Cargás datos básicos del local y foto del DNI. CUIT opcional. Te aprobamos en 24-48hs.",
      emoji: "📝",
    },
    {
      n: "02",
      title: "Subís tu menú",
      desc: "Productos, precios, fotos y horarios. Vos manejás todo desde tu panel.",
      emoji: "🍕",
    },
    {
      n: "03",
      title: "Te llegan pedidos",
      desc: "Aceptás, preparás y un rider local pasa a retirar. Si el cliente pagó online, la plata ya está en tu Mercado Pago; si es en efectivo, el rider te la rinde al volver de entregar.",
      emoji: "🛵",
    },
  ];
  return (
    <section
      id="como-funciona"
      className="py-20 bg-primary-container/12 border-y border-primary-container/30"
    >
      <div className="max-w-7xl mx-auto px-4 md:px-8">
        <Reveal>
          <p className="text-label-md font-bold uppercase tracking-wider text-primary text-center mb-2">
            Cómo funciona
          </p>
        </Reveal>
        <Reveal delay={60}>
          <h2 className="text-headline-lg md:text-headline-xl font-bold text-center mb-16">
            Empezar es muy simple.
          </h2>
        </Reveal>
        <div className="grid md:grid-cols-3 gap-6 md:gap-10 relative">
          <div
            aria-hidden
            className="hidden md:block absolute top-12 left-[16.6%] right-[16.6%] h-px"
            style={{
              backgroundImage:
                "linear-gradient(to right, var(--color-outline-variant) 50%, transparent 50%)",
              backgroundSize: "12px 1px",
            }}
          />
          {steps.map((s, i) => (
            <Reveal key={s.n} delay={i * 120}>
              <div className="relative bg-surface-container-lowest rounded-3xl p-8 shadow-card border border-outline-variant/30 text-center md:text-left">
                <div className="absolute -top-5 left-1/2 md:left-8 -translate-x-1/2 md:translate-x-0 size-12 bg-primary text-on-primary rounded-full flex items-center justify-center text-body-md font-black">
                  {s.n}
                </div>
                <div className="text-5xl mb-3 mt-2">{s.emoji}</div>
                <h3 className="text-headline-md font-bold mb-2">{s.title}</h3>
                <p className="text-body-md text-on-surface-variant">{s.desc}</p>
              </div>
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  );
}

/* ────────────────────────────── WHY PIKI ────────────────────────────── */

function WhyPiki() {
  const items = [
    {
      title: "Cero comisión, precio claro",
      desc: "No te cobramos comisión por pedido: cargás tus productos con tu precio y ese es el que cobrás. Mercado Pago descuenta aparte su propio costo de cobro.",
      icon: <Receipt className="size-6 text-primary" />,
    },
    {
      title: "Cobrás directo en tu cuenta de MP",
      desc: "Los pedidos con Mercado Pago se acreditan solos, con el precio completo de tus productos. Los de efectivo te los rinde el rider al volver de entregar: te deja el total menos su envío, con tu parte del pedido completa.",
      icon: <Wallet className="size-6 text-primary" />,
    },
    {
      title: "Riders locales, no de Uber",
      desc: "Trabajamos con repartidores locales que se mueven por barrios que conocen. Las entregas llegan más rápido y en mejor estado.",
      icon: <Bike className="size-6 text-primary" />,
    },
    {
      title: "Sin permanencia ni alta mínima",
      desc: "Si no funciona para tu local, te das de baja cuando quieras. No te ata ningún contrato ni te cobramos por estar en la plataforma.",
      icon: <Store className="size-6 text-primary" />,
    },
  ];

  return (
    <section className="py-20">
      <div className="max-w-7xl mx-auto px-4 md:px-8">
        <Reveal>
          <h2 className="text-headline-lg md:text-headline-xl font-bold text-center mb-3">
            Una alternativa{" "}
            <span className="text-primary">local y justa.</span>
          </h2>
        </Reveal>
        <Reveal delay={120}>
          <p className="text-body-md text-on-surface-variant text-center max-w-2xl mx-auto mb-12">
            Piki es la app de delivery local de tu ciudad: comisión baja,
            el dinero llega directo a tu Mercado Pago en cuanto entra el pedido,
            y soporte humano real.
          </p>
        </Reveal>
        <div className="grid sm:grid-cols-2 gap-5">
          {items.map((it, i) => (
            <Reveal key={it.title} delay={i * 80}>
              <div className="bg-surface-container-lowest rounded-2xl p-6 shadow-card border border-outline-variant/30 h-full">
                <div className="size-12 rounded-2xl bg-primary-container/40 flex items-center justify-center mb-3">
                  {it.icon}
                </div>
                <h3 className="text-headline-md font-bold mb-2">{it.title}</h3>
                <p className="text-body-md text-on-surface-variant">
                  {it.desc}
                </p>
              </div>
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  );
}

/* ────────────────────────────── COMMISSION ────────────────────────────── */

function Commission() {
  return (
    <section className="py-20 bg-primary-container/12 border-y border-primary-container/30">
      <div className="max-w-3xl mx-auto px-4 md:px-8">
        <Reveal>
          <h2 className="text-headline-lg md:text-headline-xl font-bold text-center mb-3">
            0% de comisión.
          </h2>
        </Reveal>
        <Reveal delay={120}>
          <p className="text-body-md text-on-surface-variant text-center mb-10">
            Sin alta, sin permanencia, sin gastos de mantenimiento. Cobrás el
            precio que cargaste en cada pedido.
          </p>
        </Reveal>

        <div className="max-w-sm mx-auto">
          <Reveal>
            <div className="bg-tertiary-container/30 border-2 border-tertiary/40 rounded-3xl p-8 text-center">
              <p className="text-label-md font-bold uppercase tracking-wider text-tertiary mb-1">
                Comisión
              </p>
              <p className="text-[72px] font-black text-tertiary leading-none">
                0%
              </p>
              <p className="text-body-md text-on-surface-variant mt-3">
                Cobrás el precio que cargás. Sin alta, sin permanencia.
              </p>
            </div>
          </Reveal>
        </div>

        <Reveal delay={240}>
          <div className="mt-8 bg-surface-container-lowest rounded-2xl p-5 border border-outline-variant/40">
            <p className="text-body-sm text-on-surface-variant">
              <strong className="text-on-surface">Ejemplo:</strong> un producto
              que cargás a $10.000 se acredita completo,{" "}
              <strong>$10.000</strong>, en tu cuenta de Mercado Pago, menos el
              costo de cobro de Mercado Pago. Si el pedido es en efectivo,
              cobrás igual los $10.000 y lo que le corresponde a Piki se
              descuenta solo de tu próximo pedido con Mercado Pago.
            </p>
          </div>
        </Reveal>
      </div>
    </section>
  );
}

/* ────────────────────────────── REQUIREMENTS ────────────────────────────── */

function Requirements() {
  const items = [
    {
      title: "CUIT o CUIL (si tenés)",
      desc: "Si ya estás inscripto en AFIP ingresalo. Si no, podés dejarlo vacío — no es un requisito para empezar.",
    },
    {
      title: "DNI del responsable",
      desc: "Una foto clara del frente. Lo usamos para verificar la identidad antes de activar el comercio.",
    },
    {
      title: "Ubicación del local",
      desc: "Calle, número y un pin en el mapa para que los riders sepan exactamente dónde retirar.",
    },
    {
      title: "Cuenta de Mercado Pago",
      desc: "La conectás desde tu panel en un clic. Es el único método de pago disponible en esta primera etapa.",
    },
  ];
  return (
    <section className="py-20">
      <div className="max-w-5xl mx-auto px-4 md:px-8">
        <Reveal>
          <h2 className="text-headline-lg md:text-headline-xl font-bold text-center mb-3">
            5 minutos y estos datos.
          </h2>
        </Reveal>
        <Reveal delay={120}>
          <p className="text-body-md text-on-surface-variant text-center max-w-xl mx-auto mb-10">
            Te damos de alta, revisamos los datos y te activamos en 24-48 horas
            hábiles. Te avisamos por email apenas estés online.
          </p>
        </Reveal>
        <div className="grid sm:grid-cols-2 gap-4">
          {items.map((it, i) => (
            <Reveal key={it.title} delay={i * 80}>
              <div className="flex items-start gap-3 bg-surface-container-lowest rounded-2xl p-5 shadow-card border border-outline-variant/30">
                <span className="shrink-0 mt-0.5 size-7 rounded-full bg-primary text-on-primary flex items-center justify-center text-label-md font-black">
                  {i + 1}
                </span>
                <div>
                  <p className="text-body-md font-bold mb-1">{it.title}</p>
                  <p className="text-body-sm text-on-surface-variant">
                    {it.desc}
                  </p>
                </div>
              </div>
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  );
}

/* ────────────────────────────── FAQ ────────────────────────────── */

function FAQ() {
  const items: { q: string; a: React.ReactNode }[] = [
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

  return (
    <section className="py-20 bg-primary-container/12 border-y border-primary-container/30">
      <div className="max-w-3xl mx-auto px-4 md:px-8">
        <Reveal>
          <h2 className="text-headline-lg md:text-headline-xl font-bold text-center mb-12">
            Preguntas frecuentes
          </h2>
        </Reveal>
        <div className="space-y-3">
          {items.map((it, i) => (
            <Reveal key={i} delay={i * 30}>
              <details className="group bg-surface-container-lowest rounded-2xl shadow-card border border-outline-variant/30 overflow-hidden">
                <summary className="cursor-pointer list-none flex items-center justify-between gap-4 px-5 py-4 text-body-md font-semibold hover:bg-surface-container">
                  <span>{it.q}</span>
                  <span className="shrink-0 text-primary text-body-lg group-open:rotate-45 transition-transform">
                    +
                  </span>
                </summary>
                <div className="px-5 pb-5 text-body-sm text-on-surface-variant">
                  {it.a}
                </div>
              </details>
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  );
}

/* ────────────────────────────── FINAL CTA ────────────────────────────── */

function FinalCTA() {
  return (
    <section className="py-20">
      <div className="max-w-7xl mx-auto px-4 md:px-8">
        <Reveal>
          <div className="relative overflow-hidden rounded-[40px] bg-primary text-on-primary px-8 md:px-16 py-16 md:py-20 text-center">
            <div
              aria-hidden
              className="absolute -top-20 -right-20 size-80 rounded-full bg-primary-container/30 blur-3xl"
            />
            <div
              aria-hidden
              className="absolute -bottom-20 -left-20 size-80 rounded-full bg-secondary-container/30 blur-3xl"
            />

            <h2 className="relative text-headline-xl md:text-[48px] font-black leading-[1.05] mb-4 max-w-2xl mx-auto">
              Listo para vender más en tu ciudad.
            </h2>
            <p className="relative text-body-lg opacity-90 max-w-xl mx-auto mb-8">
              5 minutos de carga, te damos respuesta en 24-48hs. Sin alta, sin
              permanencia.
            </p>
            <div className="relative flex flex-col sm:flex-row gap-3 justify-center">
              <Link
                href={SIGNUP_HREF}
                className="inline-flex items-center justify-center gap-2 bg-on-primary text-primary font-bold px-7 py-4 rounded-full text-body-md hover:opacity-95"
              >
                Sumá tu comercio
                <ChevronRight className="size-4" />
              </Link>
              <Link
                href="/contacto"
                className="inline-flex items-center justify-center gap-2 border-2 border-on-primary/40 text-on-primary font-bold px-7 py-4 rounded-full text-body-md hover:bg-on-primary/10"
              >
                <Mail className="size-4" />
                Tengo dudas
              </Link>
            </div>
            <p className="relative text-label-md opacity-80 mt-6 flex items-center justify-center gap-1.5">
              <MapPin className="size-3.5" />
              Oberá · Misiones
            </p>
          </div>
        </Reveal>
      </div>
    </section>
  );
}
