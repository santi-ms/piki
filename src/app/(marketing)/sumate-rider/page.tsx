import type { Metadata } from "next";
import Link from "next/link";
import {
  Bike,
  ChevronRight,
  Wallet,
  Clock,
  MapPin,
  Mail,
} from "@/components/icons";
import { Reveal } from "../_components/reveal";
import { getPlatformRules, tarifaDeEnvio } from "@/lib/owner-queries";
import { formatARS } from "@/lib/utils";

// Ejemplos de tarifa para la landing. Salen de la misma escala que ve el
// rider en su app (platform_settings): esta página llegó a prometer "$1.200
// por entrega" cuando la base real era $3.000 — números escritos a mano acá
// quedan viejos sin que nadie lo note, y son la oferta de trabajo pública.
type EjemplosTarifa = {
  radioKm: number;
  base: number;
  km2: number;
  precio2: number;
  km3: number;
  precio3: number;
};

function ejemplosDeTarifa(rules: Awaited<ReturnType<typeof getPlatformRules>>): EjemplosTarifa {
  const km2 = rules.deliveryBaseRadiusKm + 1.5;
  const km3 = rules.deliveryBaseRadiusKm + 3.5;
  // Por tarifaDeEnvio y no a mano: la cuenta `base + km × perKm` ignoraba el
  // escalonado, el tramo lejano, el redondeo a 50 y el piso, así que la página
  // que invita a riders anunciaba números que después no se pagaban.
  return {
    radioKm: rules.deliveryBaseRadiusKm,
    base: tarifaDeEnvio(rules, rules.deliveryBaseRadiusKm),
    km2,
    precio2: tarifaDeEnvio(rules, km2),
    km3,
    precio3: tarifaDeEnvio(rules, km3),
  };
}

const km = (n: number) => n.toLocaleString("es-AR");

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
    <main>
      <script
        type="application/ld+json"
        // eslint-disable-next-line react/no-danger
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jobPostingJsonLd) }}
      />
      <Hero tarifa={tarifa} />
      <Numbers />
      <HowItWorks />
      <WhyPiki />
      <Earnings tarifa={tarifa} />
      <Requirements />
      <FAQ tarifa={tarifa} />
      <FinalCTA />
    </main>
  );
}

/* ────────────────────────────── HERO ────────────────────────────── */

function Hero({ tarifa }: { tarifa: EjemplosTarifa }) {
  return (
    <section className="relative overflow-hidden">
      <div aria-hidden className="absolute inset-0 -z-10">
        <div className="absolute inset-0 bg-gradient-to-br from-tertiary-container/15 via-background to-background" />
        <div className="absolute -top-40 -right-40 size-[680px] rounded-full bg-tertiary/12 blur-3xl" />
        <div className="absolute top-1/3 -left-40 size-[480px] rounded-full bg-tertiary-container/20 blur-3xl" />
      </div>

      <div className="max-w-7xl mx-auto px-4 md:px-8 pt-12 md:pt-20 pb-16 md:pb-24 grid md:grid-cols-2 gap-12 items-center">
        <div>
          <Reveal>
            <p className="inline-flex items-center gap-1.5 text-label-md font-bold uppercase tracking-wider text-tertiary mb-3 bg-tertiary-container/30 px-3 py-1 rounded-full">
              <Bike className="size-3.5" />
              Para repartidores locales
            </p>
          </Reveal>
          <Reveal delay={80}>
            <h1 className="text-[40px] md:text-[60px] font-black leading-[1.05] tracking-tight text-on-surface">
              Trabajá cuando quieras.{" "}
              <span className="text-tertiary">Cobrá por viaje.</span>
            </h1>
          </Reveal>
          <Reveal delay={160}>
            <p className="mt-5 text-body-lg text-on-surface-variant max-w-md">
              Sumate a la red de repartidores de Piki. El costo de envío de
              cada entrega es tuyo completo, vos elegís el horario y trabajás
              por tu cuenta.
            </p>
          </Reveal>
          <Reveal delay={240}>
            <div className="mt-8 flex flex-col sm:flex-row gap-3">
              <Link
                href={SIGNUP_HREF}
                className="inline-flex items-center justify-center gap-2 bg-tertiary text-on-tertiary font-bold px-6 py-4 rounded-full text-body-md hover:opacity-95 shadow-floating"
              >
                Sumate como rider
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
              Sin turnos mínimos · Revisión en 24-48hs · Cualquier vehículo
            </p>
          </Reveal>
        </div>

        <Reveal delay={120} className="flex justify-center md:justify-end">
          <RiderMockup tarifa={tarifa} />
        </Reveal>
      </div>
    </section>
  );
}

function RiderMockup({ tarifa }: { tarifa: EjemplosTarifa }) {
  return (
    <div className="relative max-w-md mx-auto w-full">
      <div className="bg-surface-container-lowest rounded-3xl p-5 shadow-floating border border-outline-variant/40 -rotate-1">
        <div className="flex items-center justify-between mb-4">
          <div>
            <p className="text-headline-md font-bold">¡Hola, Juan!</p>
            <p className="text-label-md text-on-surface-variant">
              42 entregas · Moto AB123CD
            </p>
          </div>
          <div className="bg-success-container text-on-success-container text-label-md font-bold px-3 py-1 rounded-full flex items-center gap-1.5">
            <span className="size-2 rounded-full bg-success" />
            Disponible
          </div>
        </div>
        <p className="text-label-md font-bold uppercase text-on-surface-variant mb-2">
          Pedido disponible
        </p>
        <div className="bg-tertiary-container/20 border border-tertiary/40 rounded-2xl p-4">
          <div className="flex items-center justify-between mb-2">
            <p className="text-body-md font-bold">Pedido #1234</p>
            <p className="text-headline-md font-black text-tertiary">
              +{formatARS(tarifa.base)}
            </p>
          </div>
          <div className="space-y-2 text-body-sm">
            <div className="flex items-start gap-2">
              <Bike className="size-4 mt-0.5 text-primary shrink-0" />
              <div>
                <p className="font-bold">La Esquina Pizzería</p>
                <p className="text-on-surface-variant">Av. Libertad 567</p>
              </div>
            </div>
            <div className="flex items-start gap-2">
              <MapPin className="size-4 mt-0.5 text-tertiary shrink-0" />
              <div>
                <p className="font-bold">Entregar en</p>
                <p className="text-on-surface-variant">
                  Av. Sarmiento 1234 · 1.2 km
                </p>
              </div>
            </div>
          </div>
          <button className="w-full mt-3 bg-primary text-on-primary font-bold py-2.5 rounded-full text-body-sm">
            Tomar pedido
          </button>
        </div>
      </div>
      <div className="absolute -bottom-4 -left-4 bg-on-surface text-on-primary px-4 py-3 rounded-2xl shadow-floating rotate-3">
        <p className="text-label-md opacity-70">🛵 Entrega completada</p>
        <p className="text-body-sm font-bold">+{formatARS(tarifa.base)} ganados</p>
      </div>
    </div>
  );
}

/* ────────────────────────────── NUMBERS ────────────────────────────── */

function Numbers() {
  const stats = [
    { v: "$0", l: "Costo de alta" },
    { v: "100%", l: "Del envío es tuyo" },
    { v: "0 hs", l: "Turnos mínimos" },
    { v: "24-48h", l: "Revisión de tu solicitud" },
  ];
  return (
    <section className="border-y border-outline-variant/40 bg-surface-container-low/60">
      <div className="max-w-7xl mx-auto px-4 md:px-8 py-10 grid grid-cols-2 md:grid-cols-4 gap-6">
        {stats.map((s, i) => (
          <Reveal key={s.l} delay={i * 60}>
            <div>
              <p className="text-headline-lg md:text-headline-xl font-black text-tertiary">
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
      desc: "Subís foto del DNI y datos del vehículo. Te aprobamos en 24-48hs.",
      emoji: "📋",
    },
    {
      n: "02",
      title: "Ponete online",
      desc: "Cuando quieras trabajar, ponete disponible desde la app. Te avisamos cuando hay pedidos cerca.",
      emoji: "🟢",
    },
    {
      n: "03",
      title: "Entregás y cobrás",
      desc: "Retirás del comercio y llevás al cliente. Si el pedido es en efectivo, tu envío te lo quedás en el acto; si pagaron online, Piki te lo transfiere en 24-48hs.",
      emoji: "💸",
    },
  ];
  return (
    <section
      id="como-funciona"
      className="py-20 bg-tertiary-container/12 border-y border-tertiary-container/30"
    >
      <div className="max-w-7xl mx-auto px-4 md:px-8">
        <Reveal>
          <p className="text-label-md font-bold uppercase tracking-wider text-tertiary text-center mb-2">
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
                <div className="absolute -top-5 left-1/2 md:left-8 -translate-x-1/2 md:translate-x-0 size-12 bg-tertiary text-on-tertiary rounded-full flex items-center justify-center text-body-md font-black">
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
      title: "El envío es tuyo, completo",
      desc: "Sin comisiones sobre tu envío. En los pedidos en efectivo te lo quedás en el acto; en los pagados online Piki te lo transfiere dentro de las 24-48hs de la entrega.",
      icon: <Wallet className="size-6 text-tertiary" />,
    },
    {
      title: "Vos elegís cuándo trabajar",
      desc: "Sin turnos asignados ni cupos. Te ponés online cuando querés y aceptás solo los pedidos que te convienen.",
      icon: <Clock className="size-6 text-tertiary" />,
    },
    {
      title: "Distancias cortas, en tu ciudad",
      desc: "Trabajás en tu ciudad: viajes de pocos km, calles que conocés, comercios del barrio. Menos kilómetros, más vueltas.",
      icon: <MapPin className="size-6 text-tertiary" />,
    },
    {
      title: "Cualquier vehículo sirve",
      desc: "Moto, auto, bici o incluso a pie para entregas cortas. No te exigimos un tipo específico de vehículo.",
      icon: <Bike className="size-6 text-tertiary" />,
    },
  ];

  return (
    <section className="py-20">
      <div className="max-w-7xl mx-auto px-4 md:px-8">
        <Reveal>
          <p className="text-label-md font-bold uppercase tracking-wider text-tertiary text-center mb-2">
            Por qué Piki
          </p>
        </Reveal>
        <Reveal delay={60}>
          <h2 className="text-headline-lg md:text-headline-xl font-bold text-center mb-3">
            Un trabajo flexible,{" "}
            <span className="text-tertiary">cerca de tu casa.</span>
          </h2>
        </Reveal>
        <Reveal delay={120}>
          <p className="text-body-md text-on-surface-variant text-center max-w-2xl mx-auto mb-12">
            Piki es la app de delivery local de tu ciudad. Trabajás como
            repartidor independiente, en tu zona, sin tener que pagar de
            gasolina lo que ganás de propinas.
          </p>
        </Reveal>
        <div className="grid sm:grid-cols-2 gap-5">
          {items.map((it, i) => (
            <Reveal key={it.title} delay={i * 80}>
              <div className="bg-surface-container-lowest rounded-2xl p-6 shadow-card border border-outline-variant/30 h-full">
                <div className="size-12 rounded-2xl bg-tertiary-container/40 flex items-center justify-center mb-3">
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

/* ────────────────────────────── EARNINGS ────────────────────────────── */

function Earnings({ tarifa }: { tarifa: EjemplosTarifa }) {
  return (
    <section className="py-20 bg-tertiary-container/12 border-y border-tertiary-container/30">
      <div className="max-w-3xl mx-auto px-4 md:px-8">
        <Reveal>
          <p className="text-label-md font-bold uppercase tracking-wider text-tertiary text-center mb-2">
            Ganancias
          </p>
        </Reveal>
        <Reveal delay={60}>
          <h2 className="text-headline-lg md:text-headline-xl font-bold text-center mb-3">
            Cobrás por viaje.{" "}
            <span className="text-tertiary">El envío es tuyo completo.</span>
          </h2>
        </Reveal>
        <Reveal delay={120}>
          <p className="text-body-md text-on-surface-variant text-center mb-10">
            El costo de envío depende de la distancia hasta el cliente y es
            todo tuyo: en los pedidos en efectivo te lo quedás en el acto, y en
            los pagados online Piki te lo transfiere en 24-48hs.
          </p>
        </Reveal>

        <div className="grid sm:grid-cols-3 gap-4">
          <Reveal>
            <div className="bg-surface-container-lowest border border-outline-variant/40 rounded-2xl p-5 text-center">
              <p className="text-label-md font-bold uppercase tracking-wider text-on-surface-variant mb-1">
                Hasta {km(tarifa.radioKm)} km
              </p>
              <p className="text-headline-lg font-black text-tertiary">
                {formatARS(tarifa.base)}
              </p>
              <p className="text-label-md text-on-surface-variant mt-1">
                por entrega
              </p>
            </div>
          </Reveal>
          <Reveal delay={80}>
            <div className="bg-tertiary-container/30 border-2 border-tertiary/40 rounded-2xl p-5 text-center">
              <p className="text-label-md font-bold uppercase tracking-wider text-tertiary mb-1">
                {km(tarifa.km2)} km
              </p>
              <p className="text-headline-lg font-black text-tertiary">
                {formatARS(tarifa.precio2)}
              </p>
              <p className="text-label-md text-on-surface-variant mt-1">
                por entrega
              </p>
            </div>
          </Reveal>
          <Reveal delay={160}>
            <div className="bg-surface-container-lowest border border-outline-variant/40 rounded-2xl p-5 text-center">
              <p className="text-label-md font-bold uppercase tracking-wider text-on-surface-variant mb-1">
                {km(tarifa.km3)} km
              </p>
              <p className="text-headline-lg font-black text-tertiary">
                {formatARS(tarifa.precio3)}
              </p>
              <p className="text-label-md text-on-surface-variant mt-1">
                por entrega
              </p>
            </div>
          </Reveal>
        </div>

        <Reveal delay={240}>
          <p className="text-label-md text-on-surface-variant text-center mt-6">
            La tarifa vigente, calculada por distancia. El monto exacto de cada
            pedido lo ves en la app antes de tomarlo.
          </p>
        </Reveal>
      </div>
    </section>
  );
}

/* ────────────────────────────── REQUIREMENTS ────────────────────────────── */

function Requirements() {
  const items = [
    {
      title: "DNI argentino",
      desc: "Una foto del frente y otra del dorso. Usado solo para verificar identidad.",
    },
    {
      title: "Vehículo propio",
      desc: "Moto, auto, bici o a pie. Si usás moto o auto pedimos foto de la licencia de conducir.",
    },
    {
      title: "Smartphone con internet",
      desc: "Para recibir pedidos, navegar y marcar las entregas. Funciona desde el navegador, no hace falta instalar nada.",
    },
    {
      title: "Mayor de 18 años",
      desc: "Es un requisito de los términos y condiciones de la plataforma.",
    },
  ];
  return (
    <section className="py-20">
      <div className="max-w-5xl mx-auto px-4 md:px-8">
        <Reveal>
          <p className="text-label-md font-bold uppercase tracking-wider text-tertiary text-center mb-2">
            Qué necesitás
          </p>
        </Reveal>
        <Reveal delay={60}>
          <h2 className="text-headline-lg md:text-headline-xl font-bold text-center mb-3">
            Pocos requisitos, todo claro.
          </h2>
        </Reveal>
        <Reveal delay={120}>
          <p className="text-body-md text-on-surface-variant text-center max-w-xl mx-auto mb-10">
            Te damos de alta, revisamos los datos y te habilitamos en 24-48 horas
            hábiles. Te avisamos por email apenas estés online.
          </p>
        </Reveal>
        <div className="grid sm:grid-cols-2 gap-4">
          {items.map((it, i) => (
            <Reveal key={it.title} delay={i * 80}>
              <div className="flex items-start gap-3 bg-surface-container-lowest rounded-2xl p-5 shadow-card border border-outline-variant/30">
                <span className="shrink-0 mt-0.5 size-7 rounded-full bg-tertiary text-on-tertiary flex items-center justify-center text-label-md font-black">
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

function FAQ({ tarifa }: { tarifa: EjemplosTarifa }) {
  const items: { q: string; a: React.ReactNode }[] = [
    {
      q: "¿Cuándo y cómo cobro?",
      a: "Cobrás el costo de envío completo de cada entrega, sin comisiones. Si el pedido es en efectivo lo retenés en el momento, del total que cobrás en la puerta. Si el cliente pagó con Mercado Pago ya está todo abonado online, así que no cobrás nada en la puerta y te transferimos el envío — lo ves acumulado en la app y te lo pagamos aparte.",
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
      a: `Depende de cuánto tiempo estés online y de la demanda. El envío arranca en ${formatARS(tarifa.base)} por una entrega corta y sube con la distancia — un viaje de ${km(tarifa.km3)} km paga ${formatARS(tarifa.precio3)}. Si estás varias horas por día podés sumar buenas ganancias semanales.`,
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

  return (
    <section className="py-20 bg-tertiary-container/12 border-y border-tertiary-container/30">
      <div className="max-w-3xl mx-auto px-4 md:px-8">
        <Reveal>
          <p className="text-label-md font-bold uppercase tracking-wider text-tertiary text-center mb-2">
            Preguntas frecuentes
          </p>
        </Reveal>
        <Reveal delay={60}>
          <h2 className="text-headline-lg md:text-headline-xl font-bold text-center mb-12">
            Antes de sumarte
          </h2>
        </Reveal>
        <div className="space-y-3">
          {items.map((it, i) => (
            <Reveal key={i} delay={i * 30}>
              <details className="group bg-surface-container-lowest rounded-2xl shadow-card border border-outline-variant/30 overflow-hidden">
                <summary className="cursor-pointer list-none flex items-center justify-between gap-4 px-5 py-4 text-body-md font-semibold hover:bg-surface-container">
                  <span>{it.q}</span>
                  <span className="shrink-0 text-tertiary text-body-lg group-open:rotate-45 transition-transform">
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
          <div className="relative overflow-hidden rounded-[40px] bg-tertiary text-on-tertiary px-8 md:px-16 py-16 md:py-20 text-center">
            <div
              aria-hidden
              className="absolute -top-20 -right-20 size-80 rounded-full bg-tertiary-container/30 blur-3xl"
            />
            <div
              aria-hidden
              className="absolute -bottom-20 -left-20 size-80 rounded-full bg-primary-container/30 blur-3xl"
            />

            <h2 className="relative text-headline-xl md:text-[48px] font-black leading-[1.05] mb-4 max-w-2xl mx-auto">
              Listo para empezar a repartir en tu ciudad.
            </h2>
            <p className="relative text-body-lg opacity-90 max-w-xl mx-auto mb-8">
              5 minutos de carga, te respondemos en 24-48hs. Sin compromisos, sin
              turnos mínimos.
            </p>
            <div className="relative flex flex-col sm:flex-row gap-3 justify-center">
              <Link
                href={SIGNUP_HREF}
                className="inline-flex items-center justify-center gap-2 bg-on-tertiary text-tertiary font-bold px-7 py-4 rounded-full text-body-md hover:opacity-95"
              >
                Sumate como rider
                <ChevronRight className="size-4" />
              </Link>
              <Link
                href="/contacto"
                className="inline-flex items-center justify-center gap-2 border-2 border-on-tertiary/40 text-on-tertiary font-bold px-7 py-4 rounded-full text-body-md hover:bg-on-tertiary/10"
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
