import Link from "next/link";
import {
  Star,
  Clock,
  Bike,
  ChevronRight,
  Pizza,
  Pill,
  ShoppingBag,
  Beer,
  Dog,
  Flower,
  Gift,
  Store,
  MapPin,
  Heart,
} from "@/components/icons";
import { Reveal } from "./_components/reveal";
import { FAQ } from "./_components/faq";
import { PhoneMockup } from "./_components/phone-mockup";

export default function LandingPage() {
  return (
    <>
      <Header />
      <main>
        <Hero />
        <StatsBar />
        <Categories />
        <HowItWorks />
        <FeaturedBusinesses />
        <ForBusinesses />
        <ForRiders />
        <WhyPiki />
        <Coverage />
        <FAQSection />
        <FinalCTA />
      </main>
      <Footer />
    </>
  );
}

/* ────────────────────────────── HEADER ────────────────────────────── */

function Header() {
  return (
    <header className="sticky top-0 z-40 bg-background/80 backdrop-blur-md border-b border-outline-variant/40">
      <div className="max-w-7xl mx-auto px-4 md:px-8 h-16 flex items-center justify-between">
        <Link href="/" className="text-headline-md font-black text-primary tracking-tight">
          Piki
        </Link>
        <nav className="hidden md:flex items-center gap-8 text-body-sm font-semibold text-on-surface-variant">
          <a href="#como-funciona" className="hover:text-on-surface">Cómo funciona</a>
          <a href="#comercios" className="hover:text-on-surface">Comercios</a>
          <a href="#riders" className="hover:text-on-surface">Repartidores</a>
          <a href="#faq" className="hover:text-on-surface">Ayuda</a>
        </nav>
        <div className="flex items-center gap-2">
          <Link
            href="/iniciar-sesion"
            className="hidden md:inline-flex items-center px-4 py-2 rounded-full text-body-sm font-semibold text-on-surface hover:bg-surface-container"
          >
            Iniciar sesión
          </Link>
          <Link
            href="/inicio"
            className="inline-flex items-center px-4 py-2 rounded-full text-body-sm font-bold bg-primary text-on-primary hover:opacity-95"
          >
            Probar Piki
          </Link>
        </div>
      </div>
    </header>
  );
}

/* ────────────────────────────── HERO ────────────────────────────── */

function Hero() {
  return (
    <section className="relative overflow-hidden">
      {/* Background blobs */}
      <div aria-hidden className="absolute inset-0 -z-10">
        <div className="absolute inset-0 bg-gradient-to-br from-primary-container/25 via-background to-background" />
        <div className="absolute -top-40 -right-40 size-[700px] rounded-full bg-primary/35 blur-3xl" />
        <div className="absolute top-1/3 -left-40 size-[500px] rounded-full bg-primary-container/40 blur-3xl" />
        <div
          className="absolute inset-0 opacity-[0.05]"
          style={{
            backgroundImage:
              "radial-gradient(circle, currentColor 1px, transparent 1px)",
            backgroundSize: "24px 24px",
            color: "var(--color-primary)",
          }}
        />
      </div>

      <div className="max-w-7xl mx-auto px-4 md:px-8 pt-12 md:pt-20 pb-20 md:pb-32 grid md:grid-cols-2 gap-12 items-center">
        <div>
          <Reveal>
            <div className="inline-flex items-center gap-2 bg-surface-container-low border border-outline-variant/40 rounded-full px-3 py-1.5 mb-6">
              <span className="size-2 rounded-full bg-primary animate-pulse" />
              <span className="text-label-md font-bold text-on-surface">
                Hecho en Oberá
              </span>
              <Heart className="size-3.5 fill-primary text-primary" />
            </div>
          </Reveal>

          <Reveal delay={80}>
            <h1 className="text-[40px] md:text-[64px] font-black leading-[1.05] tracking-tight text-on-surface">
              Pedí lo de tu cuadra.{" "}
              <span className="text-primary">Sin moverte.</span>
            </h1>
          </Reveal>

          <Reveal delay={160}>
            <p className="mt-5 text-body-lg text-on-surface-variant max-w-md">
              Comida, farmacia, súper y más, traído por repartidores de tu
              ciudad. Listo en 30 minutos.
            </p>
          </Reveal>

          <Reveal delay={240}>
            <div className="mt-8 flex flex-col sm:flex-row gap-3">
              <Link
                href="/inicio"
                className="inline-flex items-center justify-center gap-2 bg-primary text-on-primary font-bold px-6 py-4 rounded-full text-body-md hover:opacity-95 shadow-floating"
              >
                Empezar a pedir
                <ChevronRight className="size-4" />
              </Link>
              <a
                href="#comercios"
                className="inline-flex items-center justify-center gap-2 bg-surface-container-lowest border border-outline-variant/60 text-on-surface font-bold px-6 py-4 rounded-full text-body-md hover:bg-surface-container"
              >
                Sumá tu comercio
              </a>
            </div>
          </Reveal>

          <Reveal delay={320}>
            <div className="mt-8 flex items-center gap-4 text-body-sm text-on-surface-variant">
              <div className="flex -space-x-2">
                {["bg-primary", "bg-tertiary", "bg-secondary-container"].map(
                  (c, i) => (
                    <div
                      key={i}
                      className={`size-9 rounded-full ${c} border-2 border-background flex items-center justify-center text-on-primary text-label-md font-bold`}
                    >
                      {["MA", "JP", "LU"][i]}
                    </div>
                  ),
                )}
                <div className="size-9 rounded-full bg-surface-container-high border-2 border-background flex items-center justify-center text-label-md font-bold">
                  +
                </div>
              </div>
              <div>
                <div className="flex items-center gap-1 text-on-surface font-semibold">
                  <Star className="size-4 fill-primary text-primary" />
                  4.8 · 200+ vecinos
                </div>
                <p className="text-label-md">
                  ya pidieron esta semana
                </p>
              </div>
            </div>
          </Reveal>
        </div>

        <Reveal delay={120} className="flex justify-center md:justify-end">
          <PhoneMockup />
        </Reveal>
      </div>
    </section>
  );
}

/* ────────────────────────────── STATS BAR ────────────────────────────── */

function StatsBar() {
  const stats = [
    { value: "30 min", label: "Tiempo promedio" },
    { value: "8+", label: "Comercios locales" },
    { value: "100%", label: "Repartidores de Oberá" },
    { value: "4.8 ★", label: "Calificación" },
  ];
  return (
    <section className="border-y border-outline-variant/40 bg-surface-container-low/60">
      <div className="max-w-7xl mx-auto px-4 md:px-8 py-8 grid grid-cols-2 md:grid-cols-4 gap-6">
        {stats.map((s, i) => (
          <Reveal key={s.label} delay={i * 80}>
            <div>
              <p className="text-headline-lg md:text-headline-xl font-black text-primary">
                {s.value}
              </p>
              <p className="text-body-sm text-on-surface-variant">{s.label}</p>
            </div>
          </Reveal>
        ))}
      </div>
    </section>
  );
}

/* ────────────────────────────── CATEGORIES ────────────────────────────── */

function Categories() {
  const cats = [
    { name: "Comida", Icon: Pizza, color: "bg-orange-200 text-orange-800" },
    { name: "Farmacia", Icon: Pill, color: "bg-emerald-200 text-emerald-800" },
    { name: "Súper", Icon: ShoppingBag, color: "bg-amber-200 text-amber-800" },
    { name: "Bebidas", Icon: Beer, color: "bg-yellow-200 text-yellow-800" },
    { name: "Mascotas", Icon: Dog, color: "bg-blue-200 text-blue-800" },
    { name: "Florería", Icon: Flower, color: "bg-pink-200 text-pink-800" },
    { name: "Regalos", Icon: Gift, color: "bg-rose-200 text-rose-800" },
    { name: "Otros", Icon: Store, color: "bg-purple-200 text-purple-800" },
  ];
  return (
    <section className="max-w-7xl mx-auto px-4 md:px-8 py-20">
      <Reveal>
        <h2 className="text-headline-lg md:text-headline-xl font-bold text-center mb-3">
          Todo lo de tu barrio,{" "}
          <span className="text-primary">a un toque.</span>
        </h2>
      </Reveal>
      <Reveal delay={80}>
        <p className="text-body-md text-on-surface-variant text-center max-w-xl mx-auto mb-12">
          Desde la pizzería de la esquina hasta la farmacia de guardia. Si está
          en Oberá, está en Piki.
        </p>
      </Reveal>
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        {cats.map((c, i) => (
          <Reveal key={c.name} delay={i * 50}>
            <div className="group bg-surface-container-lowest rounded-2xl p-5 shadow-card hover:-translate-y-1 transition-transform border border-outline-variant/30 cursor-pointer">
              <div
                className={`size-14 rounded-2xl ${c.color} flex items-center justify-center mb-3 group-hover:scale-110 transition-transform`}
              >
                <c.Icon className="size-7" />
              </div>
              <p className="text-body-md font-bold">{c.name}</p>
              <p className="text-label-md text-on-surface-variant mt-1">
                Ver todos →
              </p>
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
      title: "Elegí tu comercio",
      desc: "Buscá entre los locales que ya conocés y otros nuevos para descubrir.",
      emoji: "🛍️",
    },
    {
      n: "02",
      title: "Armá tu pedido",
      desc: "Sumá productos al carrito y pagá con tarjeta o en efectivo.",
      emoji: "💳",
    },
    {
      n: "03",
      title: "Recibilo en tu casa",
      desc: "Un rider de Oberá te lo lleva en 30 minutos. Seguís el pedido en vivo.",
      emoji: "🛵",
    },
  ];
  return (
    <section id="como-funciona" className="py-20 bg-primary-container/12 border-y border-primary-container/30">
      <div className="max-w-7xl mx-auto px-4 md:px-8">
        <Reveal>
          <p className="text-label-md font-bold uppercase tracking-wider text-primary text-center mb-2">
            Cómo funciona
          </p>
        </Reveal>
        <Reveal delay={60}>
          <h2 className="text-headline-lg md:text-headline-xl font-bold text-center mb-16">
            Pedir es facilísimo.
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

/* ────────────────────────────── FEATURED BUSINESSES ────────────────────────────── */

function FeaturedBusinesses() {
  const items = [
    {
      name: "La Esquina Pizzería",
      cat: "Pizzas · Empanadas",
      rating: 4.8,
      time: "30 min",
      cover: "from-orange-300 via-red-400 to-rose-500",
    },
    {
      name: "Súper Don Pepe",
      cat: "Almacén · Bebidas",
      rating: 4.4,
      time: "25 min",
      cover: "from-emerald-300 via-green-400 to-teal-500",
    },
    {
      name: "Farmacia del Centro",
      cat: "Farmacia 24hs",
      rating: 4.6,
      time: "20 min",
      cover: "from-sky-300 via-blue-400 to-indigo-500",
    },
  ];
  return (
    <section className="max-w-7xl mx-auto px-4 md:px-8 py-20">
      <div className="flex items-end justify-between mb-10 flex-wrap gap-4">
        <Reveal>
          <div>
            <p className="text-label-md font-bold uppercase tracking-wider text-primary mb-2">
              Comercios
            </p>
            <h2 className="text-headline-lg md:text-headline-xl font-bold">
              Ya están en Piki
            </h2>
          </div>
        </Reveal>
        <Reveal delay={80}>
          <Link
            href="/inicio"
            className="text-body-sm font-bold text-primary flex items-center gap-1"
          >
            Ver todos
            <ChevronRight className="size-4" />
          </Link>
        </Reveal>
      </div>
      <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
        {items.map((b, i) => (
          <Reveal key={b.name} delay={i * 100}>
            <div className="group bg-surface-container-lowest rounded-2xl overflow-hidden shadow-card border border-outline-variant/30 hover:-translate-y-1 transition-transform">
              <div
                className={`relative aspect-[16/10] bg-gradient-to-br ${b.cover}`}
              >
                <div className="absolute top-3 left-3 bg-surface-container-lowest/95 text-label-md font-bold px-2.5 py-1 rounded-full">
                  {b.cat.split(" · ")[0]}
                </div>
                <div className="absolute bottom-3 right-3 bg-surface-container-lowest/95 text-label-md font-bold px-2.5 py-1 rounded-full flex items-center gap-1">
                  <Star className="size-3 fill-primary text-primary" />
                  {b.rating}
                </div>
              </div>
              <div className="p-5">
                <h3 className="text-headline-md font-bold mb-1">{b.name}</h3>
                <p className="text-body-sm text-on-surface-variant mb-3">
                  {b.cat}
                </p>
                <div className="flex items-center gap-3 text-body-sm text-on-surface-variant">
                  <span className="flex items-center gap-1">
                    <Clock className="size-3.5" />
                    {b.time}
                  </span>
                  <span className="flex items-center gap-1">
                    <Bike className="size-3.5" />
                    Envío desde $800
                  </span>
                </div>
              </div>
            </div>
          </Reveal>
        ))}
      </div>
    </section>
  );
}

/* ────────────────────────────── FOR BUSINESSES ────────────────────────────── */

function ForBusinesses() {
  const benefits = [
    "Comisión justa, sin letra chica",
    "Pagos directos a tu Mercado Pago",
    "Panel para gestionar tu menú",
    "Soporte humano de Oberá",
  ];
  return (
    <section
      id="comercios"
      className="bg-primary-container/12 border-y border-primary-container/30 py-20"
    >
      <div className="max-w-7xl mx-auto px-4 md:px-8 grid md:grid-cols-2 gap-12 items-center">
        <Reveal>
          <div>
            <p className="text-label-md font-bold uppercase tracking-wider text-primary mb-3">
              Para comercios
            </p>
            <h2 className="text-headline-lg md:text-headline-xl font-bold mb-4 leading-tight">
              Vendé más,{" "}
              <span className="text-primary">sin pagar de más.</span>
            </h2>
            <p className="text-body-lg text-on-surface-variant mb-8 max-w-md">
              Una alternativa local a las apps grandes. Pagás menos comisión y
              cobrás directo, sin intermediarios opacos.
            </p>
            <ul className="space-y-3 mb-8">
              {benefits.map((b) => (
                <li key={b} className="flex items-start gap-3">
                  <span className="shrink-0 mt-0.5 size-6 rounded-full bg-primary text-on-primary flex items-center justify-center text-label-md font-black">
                    ✓
                  </span>
                  <span className="text-body-md">{b}</span>
                </li>
              ))}
            </ul>
            <Link
              href="/iniciar-sesion?next=/admin"
              className="inline-flex items-center gap-2 bg-primary text-on-primary font-bold px-6 py-4 rounded-full text-body-md shadow-floating hover:opacity-95"
            >
              Sumá tu comercio
              <ChevronRight className="size-4" />
            </Link>
          </div>
        </Reveal>
        <Reveal delay={120}>
          <DashboardMockup />
        </Reveal>
      </div>
    </section>
  );
}

function DashboardMockup() {
  return (
    <div className="relative max-w-md mx-auto">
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
            <p className="text-label-md text-on-surface-variant">Entregados</p>
            <p className="text-headline-md font-black">21</p>
          </div>
          <div className="bg-surface-container-low rounded-xl p-3">
            <p className="text-label-md text-on-surface-variant">Recaudado</p>
            <p className="text-headline-md font-black">$184k</p>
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
      {/* Floating notification */}
      <div className="absolute -top-4 -right-4 bg-on-surface text-on-primary px-4 py-3 rounded-2xl shadow-floating max-w-[200px] -rotate-3">
        <p className="text-label-md opacity-70">🔔 Nuevo pedido</p>
        <p className="text-body-sm font-bold">+$2.400 para vos</p>
      </div>
    </div>
  );
}

/* ────────────────────────────── FOR RIDERS ────────────────────────────── */

function ForRiders() {
  return (
    <section id="riders" className="py-20">
      <div className="max-w-7xl mx-auto px-4 md:px-8 grid md:grid-cols-2 gap-12 items-center">
        <Reveal className="md:order-2">
          <div>
            <p className="text-label-md font-bold uppercase tracking-wider text-tertiary mb-3">
              Para repartidores
            </p>
            <h2 className="text-headline-lg md:text-headline-xl font-bold mb-4 leading-tight">
              Trabajá cuando quieras,{" "}
              <span className="text-tertiary">en tu propio barrio.</span>
            </h2>
            <p className="text-body-lg text-on-surface-variant mb-8 max-w-md">
              Vos elegís los horarios. Cobrás por entrega. Movete por Oberá con
              tu moto, bici o auto.
            </p>
            <div className="grid grid-cols-3 gap-3 mb-8">
              {[
                { v: "$15k+", l: "Por turno típico" },
                { v: "5 km", l: "Distancia máxima" },
                { v: "Semanal", l: "Liquidación MP" },
              ].map((s) => (
                <div
                  key={s.l}
                  className="bg-surface-container-lowest rounded-2xl p-4 shadow-card border border-outline-variant/30"
                >
                  <p className="text-headline-md font-black text-tertiary">
                    {s.v}
                  </p>
                  <p className="text-label-md text-on-surface-variant">
                    {s.l}
                  </p>
                </div>
              ))}
            </div>
            <Link
              href="/rider/onboarding"
              className="inline-flex items-center gap-2 bg-tertiary text-on-tertiary font-bold px-6 py-4 rounded-full text-body-md shadow-floating hover:opacity-95"
            >
              Sumate como rider
              <ChevronRight className="size-4" />
            </Link>
          </div>
        </Reveal>
        <Reveal delay={120} className="md:order-1">
          <RiderMockup />
        </Reveal>
      </div>
    </section>
  );
}

function RiderMockup() {
  return (
    <div className="relative max-w-md mx-auto">
      <div className="bg-surface-container-lowest rounded-3xl p-5 shadow-floating border border-outline-variant/40 -rotate-1">
        <div className="flex items-center justify-between mb-4">
          <div>
            <p className="text-headline-md font-bold">¡Hola, Juan!</p>
            <p className="text-label-md text-on-surface-variant">
              42 entregas · Moto AB123CD
            </p>
          </div>
          <div className="bg-success/15 text-success text-label-md font-bold px-3 py-1 rounded-full flex items-center gap-1.5">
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
            <p className="text-headline-md font-black text-tertiary">+$2.400</p>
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
        <p className="text-body-sm font-bold">+$1.800 cobrados</p>
      </div>
    </div>
  );
}

/* ────────────────────────────── WHY PIKI ────────────────────────────── */

function WhyPiki() {
  const items = [
    {
      emoji: "🏘️",
      title: "100% Oberá",
      desc: "Repartidores y comercios de tu ciudad, no de un call center.",
    },
    {
      emoji: "💸",
      title: "Comisión justa",
      desc: "Los comercios cobran lo que les corresponde. Sin sorpresas.",
    },
    {
      emoji: "💬",
      title: "Soporte real",
      desc: "Hablás con personas, no con un bot que tarda 3 días.",
    },
    {
      emoji: "👀",
      title: "Sin letra chica",
      desc: "El precio que ves es el que pagás. Sin cargos ocultos.",
    },
  ];
  return (
    <section className="bg-primary-container/12 border-y border-primary-container/30 py-20">
      <div className="max-w-7xl mx-auto px-4 md:px-8">
        <Reveal>
          <p className="text-label-md font-bold uppercase tracking-wider text-primary text-center mb-2">
            Diferencias
          </p>
        </Reveal>
        <Reveal delay={60}>
          <h2 className="text-headline-lg md:text-headline-xl font-bold text-center mb-12">
            ¿Por qué Piki y no las apps grandes?
          </h2>
        </Reveal>
        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {items.map((it, i) => (
            <Reveal key={it.title} delay={i * 80}>
              <div className="bg-surface-container-lowest rounded-2xl p-6 shadow-card border border-outline-variant/30 h-full">
                <div className="text-4xl mb-4">{it.emoji}</div>
                <h3 className="text-body-lg font-bold mb-2">{it.title}</h3>
                <p className="text-body-sm text-on-surface-variant">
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

/* ────────────────────────────── COVERAGE ────────────────────────────── */

function Coverage() {
  return (
    <section className="py-20">
      <div className="max-w-7xl mx-auto px-4 md:px-8 grid md:grid-cols-2 gap-12 items-center">
        <Reveal>
          <div>
            <p className="text-label-md font-bold uppercase tracking-wider text-primary mb-3">
              Cobertura
            </p>
            <h2 className="text-headline-lg md:text-headline-xl font-bold mb-4 leading-tight">
              Por ahora, todo Oberá.{" "}
              <span className="text-primary">Pronto, toda la región.</span>
            </h2>
            <p className="text-body-lg text-on-surface-variant mb-6">
              Estamos en el centro y en la mayoría de los barrios. Si tu casa
              todavía no entra, dejanos tu mail y te avisamos cuando lleguemos.
            </p>
            <form className="flex flex-col sm:flex-row gap-2 max-w-md">
              <input
                type="email"
                placeholder="tu@email.com"
                className="flex-1 bg-surface-container-lowest border border-outline-variant/60 focus:border-primary focus:outline-none rounded-full px-5 py-3 text-body-md"
              />
              <button
                type="submit"
                className="bg-primary text-on-primary font-bold px-5 py-3 rounded-full text-body-sm whitespace-nowrap"
              >
                Avisame
              </button>
            </form>
          </div>
        </Reveal>
        <Reveal delay={120}>
          <CoverageMap />
        </Reveal>
      </div>
    </section>
  );
}

function CoverageMap() {
  return (
    <div className="relative aspect-square max-w-md mx-auto">
      <div className="absolute inset-0 rounded-[40%_60%_50%_50%/40%_50%_60%_50%] bg-gradient-to-br from-primary-container/20 to-primary/10 border border-primary/20" />
      {/* Distant towns */}
      <span className="absolute top-[10%] left-[12%] text-label-md text-on-surface-variant/60 italic">
        Campo Viera
      </span>
      <span className="absolute top-[18%] right-[8%] text-label-md text-on-surface-variant/60 italic">
        Guaraní
      </span>
      <span className="absolute bottom-[15%] left-[20%] text-label-md text-on-surface-variant/60 italic">
        Panambí
      </span>
      <span className="absolute bottom-[12%] right-[15%] text-label-md text-on-surface-variant/60 italic">
        San Vicente
      </span>

      {/* Center radius rings */}
      <div className="absolute inset-1/2 -translate-x-1/2 -translate-y-1/2 size-48 rounded-full bg-primary/10 animate-ping-slow" />
      <div className="absolute inset-1/2 -translate-x-1/2 -translate-y-1/2 size-32 rounded-full bg-primary/15" />
      <div className="absolute inset-1/2 -translate-x-1/2 -translate-y-1/2 size-20 rounded-full bg-primary/25" />

      {/* Center pin */}
      <div className="absolute inset-1/2 -translate-x-1/2 -translate-y-1/2 size-16 rounded-full bg-primary text-on-primary flex flex-col items-center justify-center shadow-floating">
        <MapPin className="size-6" />
        <p className="text-[9px] font-black uppercase mt-0.5">Oberá</p>
      </div>
    </div>
  );
}

/* ────────────────────────────── FAQ ────────────────────────────── */

function FAQSection() {
  return (
    <section
      id="faq"
      className="bg-primary-container/12 border-y border-primary-container/30 py-20"
    >
      <div className="max-w-3xl mx-auto px-4 md:px-8">
        <Reveal>
          <p className="text-label-md font-bold uppercase tracking-wider text-primary text-center mb-2">
            Ayuda
          </p>
        </Reveal>
        <Reveal delay={60}>
          <h2 className="text-headline-lg md:text-headline-xl font-bold text-center mb-12">
            Preguntas que nos hacen siempre
          </h2>
        </Reveal>
        <Reveal delay={120}>
          <FAQ />
        </Reveal>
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
          <div className="relative overflow-hidden rounded-[40px] bg-primary text-on-primary px-8 md:px-16 py-16 md:py-24 text-center">
            {/* Decorative blurs */}
            <div
              aria-hidden
              className="absolute -top-20 -right-20 size-80 rounded-full bg-primary-container/30 blur-3xl"
            />
            <div
              aria-hidden
              className="absolute -bottom-20 -left-20 size-80 rounded-full bg-secondary-container/30 blur-3xl"
            />

            <h2 className="relative text-headline-xl md:text-[56px] font-black leading-[1.05] mb-4 max-w-2xl mx-auto">
              Listo para pedir lo de siempre,{" "}
              <span className="text-primary-container">más rápido.</span>
            </h2>
            <p className="relative text-body-lg opacity-90 max-w-xl mx-auto mb-8">
              Empezá ahora — sin descargas, sin esperas. Funciona en tu
              navegador y se instala como app.
            </p>
            <div className="relative flex flex-col sm:flex-row gap-3 justify-center">
              <Link
                href="/inicio"
                className="inline-flex items-center justify-center gap-2 bg-on-primary text-primary font-bold px-7 py-4 rounded-full text-body-md hover:opacity-95"
              >
                Abrir Piki
                <ChevronRight className="size-4" />
              </Link>
              <Link
                href="/iniciar-sesion?next=/admin"
                className="inline-flex items-center justify-center gap-2 border-2 border-on-primary/40 text-on-primary font-bold px-7 py-4 rounded-full text-body-md hover:bg-on-primary/10"
              >
                Sumar mi comercio
              </Link>
            </div>
          </div>
        </Reveal>
      </div>
    </section>
  );
}

/* ────────────────────────────── FOOTER ────────────────────────────── */

function Footer() {
  return (
    <footer className="bg-on-surface text-on-primary">
      <div className="max-w-7xl mx-auto px-4 md:px-8 py-16 grid md:grid-cols-4 gap-10">
        <div>
          <p className="text-headline-md font-black mb-2">Piki</p>
          <p className="text-body-sm opacity-70">
            Oberá, Misiones · Argentina
          </p>
          <p className="text-body-sm opacity-70 mt-3 max-w-[18rem]">
            El delivery local, hecho por y para vecinos.
          </p>
        </div>
        <FooterCol
          title="Producto"
          links={[
            ["Comercios", "#comercios"],
            ["Repartidores", "#riders"],
            ["Cobertura", "#"],
            ["Ayuda", "#faq"],
          ]}
        />
        <FooterCol
          title="Empresa"
          links={[
            ["Sobre Piki", "#"],
            ["Trabajá con nosotros", "#"],
            ["Contacto", "#"],
          ]}
        />
        <FooterCol
          title="Legales"
          links={[
            ["Términos", "#"],
            ["Privacidad", "#"],
            ["Defensa al consumidor", "#"],
          ]}
        />
      </div>
      <div className="border-t border-on-primary/10">
        <div className="max-w-7xl mx-auto px-4 md:px-8 py-6 flex flex-col md:flex-row items-center justify-between gap-3 text-label-md opacity-70">
          <p>© 2026 Piki · Hecho con ❤️ en Oberá</p>
          <div className="flex items-center gap-3">
            <a href="#" aria-label="Instagram" className="hover:opacity-100">Instagram</a>
            <span>·</span>
            <a href="#" aria-label="WhatsApp" className="hover:opacity-100">WhatsApp</a>
            <span>·</span>
            <a href="#" aria-label="TikTok" className="hover:opacity-100">TikTok</a>
          </div>
        </div>
      </div>
    </footer>
  );
}

function FooterCol({
  title,
  links,
}: {
  title: string;
  links: [string, string][];
}) {
  return (
    <div>
      <p className="text-label-md font-bold uppercase tracking-wider opacity-70 mb-3">
        {title}
      </p>
      <ul className="space-y-2 text-body-sm">
        {links.map(([label, href]) => (
          <li key={label}>
            <a href={href} className="hover:opacity-90 opacity-80">
              {label}
            </a>
          </li>
        ))}
      </ul>
    </div>
  );
}
