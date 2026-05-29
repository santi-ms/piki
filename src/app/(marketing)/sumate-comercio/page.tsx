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

export const metadata: Metadata = {
  title: { absolute: "Sumá tu comercio a Piki — Delivery en Oberá" },
  description:
    "Vendé más con el delivery local de Oberá. 8% bonificado los primeros 3 meses, 15% después. Cobrás directo en Mercado Pago. Sin alta mínima ni permanencia.",
  alternates: { canonical: "/sumate-comercio" },
  openGraph: {
    title: "Sumá tu comercio a Piki",
    description:
      "8% bonificado los primeros 3 meses · Cobrás directo en Mercado Pago · Sin permanencia",
    type: "website",
  },
};

const SIGNUP_HREF = "/admin/nuevo";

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
    "Sumá tu comercio a Piki, la app de delivery local de Oberá. 8% de comisión bonificada los primeros 3 meses, 15% después. Cobrás directo en Mercado Pago, sin alta ni permanencia.",
  provider: {
    "@type": "Organization",
    name: "Piki",
    sameAs: SITE_URL,
    logo: `${SITE_URL}/icon-512.png`,
  },
  areaServed: {
    "@type": "City",
    name: "Oberá",
    address: {
      "@type": "PostalAddress",
      addressRegion: "Misiones",
      addressCountry: "AR",
    },
  },
  offers: {
    "@type": "Offer",
    price: "8",
    priceCurrency: "ARS",
    priceSpecification: {
      "@type": "UnitPriceSpecification",
      priceType: "https://schema.org/Commission",
      unitText: "porcentaje del subtotal",
    },
    description:
      "8% bonificada los primeros 3 meses desde la activación. Después, 15% de comisión estándar.",
    url: `${SITE_URL}/sumate-comercio`,
  },
  url: `${SITE_URL}/sumate-comercio`,
};

export default function SumateComercioPage() {
  return (
    <main>
      <script
        type="application/ld+json"
        // eslint-disable-next-line react/no-danger
        dangerouslySetInnerHTML={{ __html: JSON.stringify(serviceJsonLd) }}
      />
      <Hero />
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

/* ────────────────────────────── HERO ────────────────────────────── */

function Hero() {
  return (
    <section className="relative overflow-hidden">
      <div aria-hidden className="absolute inset-0 -z-10">
        <div className="absolute inset-0 bg-gradient-to-br from-primary-container/30 via-background to-background" />
        <div className="absolute -top-40 -right-40 size-[680px] rounded-full bg-primary/30 blur-3xl" />
        <div className="absolute top-1/3 -left-40 size-[480px] rounded-full bg-primary-container/40 blur-3xl" />
      </div>

      <div className="max-w-7xl mx-auto px-4 md:px-8 pt-12 md:pt-20 pb-16 md:pb-24 grid md:grid-cols-2 gap-12 items-center">
        <div>
          <Reveal>
            <p className="inline-flex items-center gap-1.5 text-label-md font-bold uppercase tracking-wider text-primary mb-3 bg-primary-container/30 px-3 py-1 rounded-full">
              <Store className="size-3.5" />
              Para comercios de Oberá
            </p>
          </Reveal>
          <Reveal delay={80}>
            <h1 className="text-[40px] md:text-[60px] font-black leading-[1.05] tracking-tight text-on-surface">
              Más pedidos.{" "}
              <span className="text-primary">Menos comisión.</span>
            </h1>
          </Reveal>
          <Reveal delay={160}>
            <p className="mt-5 text-body-lg text-on-surface-variant max-w-md">
              El delivery local de Oberá. Sumá tu comercio y empezá a recibir
              pedidos online sin pagar lo que te cobran las apps grandes.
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
          <div className="bg-success/15 text-success text-label-md font-bold px-3 py-1 rounded-full flex items-center gap-1.5">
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
              Comisión bonif.
            </p>
            <p className="text-headline-md font-black text-tertiary">8%</p>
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
    { v: "8%", l: "Comisión los primeros 3 meses" },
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
      desc: "Aceptás, preparás y un rider de Oberá pasa a retirar. El pago ya está acreditado en tu cuenta de Mercado Pago.",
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
      title: "Comisión clara, sin sorpresas",
      desc: "8% bonificado los primeros 3 meses, 15% después. Sin letra chica, sin recargos ocultos. Si en algún momento cambia, te avisamos con 30 días.",
      icon: <Receipt className="size-6 text-primary" />,
    },
    {
      title: "Cobrás directo en tu cuenta de MP",
      desc: "Cada pedido se acredita automáticamente en tu cuenta de Mercado Pago, con la comisión ya descontada. Sin esperar liquidaciones ni transferencias manuales.",
      icon: <Wallet className="size-6 text-primary" />,
    },
    {
      title: "Riders de Oberá, no de Uber",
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
          <p className="text-label-md font-bold uppercase tracking-wider text-primary text-center mb-2">
            Por qué Piki
          </p>
        </Reveal>
        <Reveal delay={60}>
          <h2 className="text-headline-lg md:text-headline-xl font-bold text-center mb-3">
            Una alternativa{" "}
            <span className="text-primary">local y justa.</span>
          </h2>
        </Reveal>
        <Reveal delay={120}>
          <p className="text-body-md text-on-surface-variant text-center max-w-2xl mx-auto mb-12">
            Piki es la primera y única app de delivery de Oberá: comisión baja,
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
          <p className="text-label-md font-bold uppercase tracking-wider text-primary text-center mb-2">
            Comisión
          </p>
        </Reveal>
        <Reveal delay={60}>
          <h2 className="text-headline-lg md:text-headline-xl font-bold text-center mb-3">
            8% los primeros 3 meses.{" "}
            <span className="text-primary">15% después.</span>
          </h2>
        </Reveal>
        <Reveal delay={120}>
          <p className="text-body-md text-on-surface-variant text-center mb-10">
            Sin alta, sin permanencia, sin gastos de mantenimiento. Solo pagás
            comisión por los pedidos que efectivamente vendés.
          </p>
        </Reveal>

        <div className="grid sm:grid-cols-2 gap-4">
          <Reveal>
            <div className="bg-tertiary-container/30 border-2 border-tertiary/40 rounded-3xl p-6">
              <p className="text-label-md font-bold uppercase tracking-wider text-tertiary mb-1">
                Mes 1 al 3
              </p>
              <p className="text-[56px] font-black text-tertiary leading-none">
                8%
              </p>
              <p className="text-body-md text-on-surface-variant mt-2">
                Bonificación de arranque para que pruebes la plataforma sin
                riesgo.
              </p>
            </div>
          </Reveal>
          <Reveal delay={120}>
            <div className="bg-surface-container-lowest border border-outline-variant/40 rounded-3xl p-6">
              <p className="text-label-md font-bold uppercase tracking-wider text-on-surface-variant mb-1">
                Desde el mes 4
              </p>
              <p className="text-[56px] font-black leading-none">15%</p>
              <p className="text-body-md text-on-surface-variant mt-2">
                Tarifa estándar, sin alta ni permanencia.
              </p>
            </div>
          </Reveal>
        </div>

        <Reveal delay={240}>
          <div className="mt-8 bg-surface-container-lowest rounded-2xl p-5 border border-outline-variant/40">
            <p className="text-body-sm text-on-surface-variant">
              <strong className="text-on-surface">Ejemplo:</strong> un pedido de
              $10.000 con 8% — se acreditan <strong>$9.200</strong> en tu
              cuenta de Mercado Pago automáticamente. Los $800 restantes son
              la comisión de Piki.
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
          <p className="text-label-md font-bold uppercase tracking-wider text-primary text-center mb-2">
            Qué necesitás
          </p>
        </Reveal>
        <Reveal delay={60}>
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
      a: "8% sobre el subtotal de cada pedido entregado, durante los primeros 3 meses desde la activación. A partir del cuarto mes, 15%. No cobramos alta ni mantenimiento mensual.",
    },
    {
      q: "¿Cuándo cobro lo que vendo?",
      a: "Cada pedido se acredita automáticamente en tu cuenta de Mercado Pago en cuanto el cliente paga, con la comisión de Piki ya descontada. En esta primera etapa trabajamos solo con Mercado Pago; próximamente sumaremos el pago en efectivo.",
    },
    {
      q: "¿Tengo que tener delivery propio?",
      a: "No. La red de riders de Piki retira el pedido de tu local y se lo lleva al cliente. Vos te enfocás en preparar la orden.",
    },
    {
      q: "¿Puedo tener mi local en otra app y también en Piki?",
      a: "Sí. Piki no exige exclusividad. Podés sumarte y seguir vendiendo por otros canales.",
    },
    {
      q: "¿Hay permanencia o contrato a largo plazo?",
      a: "No. Te das de baja cuando quieras desde el panel o escribiéndonos a soporte. Solo pagás comisión sobre lo que vendés.",
    },
    {
      q: "¿Aceptan locales que recién empiezan o sin local físico?",
      a: "Sí, evaluamos caso por caso. Pedimos CUIT y DNI del responsable como base. Si no tenés local físico (cocina cerrada o emprendimiento desde casa), contanos por contacto antes de cargar.",
    },
    {
      q: "¿Quién paga el envío al cliente?",
      a: "El cliente le paga el costo de envío directamente al rider cuando recibe el pedido (en efectivo o por transferencia). Es independiente de tu comisión: vos recibís el 100% del subtotal menos la comisión de Piki.",
    },
  ];

  return (
    <section className="py-20 bg-primary-container/12 border-y border-primary-container/30">
      <div className="max-w-3xl mx-auto px-4 md:px-8">
        <Reveal>
          <p className="text-label-md font-bold uppercase tracking-wider text-primary text-center mb-2">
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
              Listo para vender más en Oberá.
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
