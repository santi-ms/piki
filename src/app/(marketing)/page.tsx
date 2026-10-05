import Link from "next/link";
import Image from "next/image";
import {
  Bike,
  ChevronRight,
  Pizza,
  Coffee,
  Pill,
  ShoppingBag,
  Beer,
  Dog,
  Flower,
  Gift,
  Store,
  MapPin,
  Wallet,
  Bell,
} from "@/components/icons";
import { Reveal } from "./_components/reveal";
import { FAQ } from "./_components/faq";
import { HeroIllustration } from "./_components/hero-illustration";
import { AppStoreButton } from "./_components/app-store-button";
import { PlayStoreButton } from "./_components/play-store-button";
import { SplitText } from "@/components/split-text";
import { getCurrentUser } from "@/lib/supabase/auth";
import { getCities, getComerciosConLogo } from "@/lib/queries";
import { NativeHomeRedirect } from "./native-home-redirect";

export default async function LandingPage() {
  const [user, cities, comercios] = await Promise.all([
    getCurrentUser(),
    getCities(),
    getComerciosConLogo(),
  ]);
  const isLoggedIn = Boolean(user);
  // getCities() devuelve todas las ciudades activas, incluidas las que están
  // en pre-lanzamiento. Usarlas todas hacía que la landing dijera "Ya estamos
  // en El Dorado, Oberá y Paso de los Libres" cuando en dos de las tres no se
  // puede pedir: el visitante entra, elige su ciudad y se encuentra con que
  // ningún comercio le vende. Acá sólo van las que operan de verdad.
  const operativas = cities.filter((c) => !c.is_pre_launch).map((c) => c.name);
  const cityNames = operativas.length > 0 ? operativas : ["Oberá"];
  const proximas = cities.filter((c) => c.is_pre_launch).map((c) => c.name);
  // La provincia sale de las ciudades donde se opera. Estaba escrita "Misiones"
  // fija, y con Goya o Paso de los Libres —que son de Corrientes— la portada
  // habría mandado a media zona a la provincia equivocada. Cuando hay más de
  // una, se dice "Argentina" y no una lista larga arriba del logo.
  const provincias = [
    ...new Set(cities.filter((c) => !c.is_pre_launch).map((c) => c.province)),
  ];
  const region = provincias.length === 1 ? provincias[0] : "Argentina";

  return (
    <main>
      {/* En la app nativa redirige al catálogo (/inicio); en web no hace nada */}
      <NativeHomeRedirect />
      <Hero isLoggedIn={isLoggedIn} cityNames={cityNames} region={region} />
      <StatsBar />
      <ComerciosConLogo comercios={comercios} />
      <Categories />
      <HowItWorks />
      <ForBusinesses />
      <ForRiders />
      <Coverage cityNames={cityNames} proximas={proximas} />
      <FAQSection />
      <FinalCTA />
    </main>
  );
}

function joinNatural(names: string[]): string {
  if (names.length === 0) return "Misiones";
  if (names.length === 1) return names[0];
  return `${names.slice(0, -1).join(", ")} y ${names[names.length - 1]}`;
}

/* ────────────────────────────── HERO ────────────────────────────── */

function Hero({
  isLoggedIn,
  cityNames,
  region,
}: {
  isLoggedIn: boolean;
  cityNames: string[];
  region: string;
}) {
  // "Explorar comercios" lleva al catálogo, con o sin sesión. Antes, sin
  // sesión mandaba a /registro: el botón decía "explorar" y lo que aparecía
  // era un formulario. Pedir el mail antes de mostrar un solo precio es el
  // peor orden posible, y además el catálogo NO necesita cuenta — /inicio es
  // público, el proxy no lo protege y la cuenta recién hace falta al
  // confirmar el pedido. Venía del modelo de lista de espera, de cuando
  // todavía no se podía pedir en ninguna ciudad.
  const ctaHref = "/inicio";
  const loginHref = isLoggedIn ? "/inicio" : "/iniciar-sesion";

  return (
    <section className="relative mx-auto w-full max-w-md md:max-w-6xl flex flex-col md:justify-center gap-8 md:gap-10 px-5 md:px-8 py-10 md:py-16">
      {/* Glow naranja arriba */}
      <div aria-hidden className="absolute inset-0 -z-10 overflow-hidden pointer-events-none">
        <div
          className="absolute -top-8 left-1/2 -translate-x-1/2 md:left-0 md:translate-x-0 w-[380px] h-[380px] md:w-[680px] md:h-[680px] rounded-full blur-3xl"
          style={{
            background:
              "radial-gradient(circle, color-mix(in srgb, var(--color-primary) 13%, transparent) 0%, transparent 70%)",
          }}
        />
      </div>

      {/* Logo */}
      <div className="text-center md:text-left">
        <p className="text-[30px] md:text-[34px] font-black text-primary leading-none tracking-tight">
          piki
        </p>
        <p className="text-label-md md:text-body-md text-on-surface-variant mt-1">
          {joinNatural(cityNames)} · {region}
        </p>
      </div>

      {/* Hero card + ilustración (desktop) */}
      <div className="grid md:grid-cols-2 gap-6 md:gap-10 md:items-center">
        <div
          className="w-full rounded-3xl p-6 md:p-12 flex flex-col md:justify-center"
          style={{
            background: "var(--marketing-peach)",
            boxShadow:
              "0 8px 24px color-mix(in srgb, var(--color-primary) 15%, transparent)",
          }}
        >
          <h1 className="text-[42px] md:text-[48px] font-black leading-[1.1] tracking-tight text-on-surface mb-3 text-center md:text-left">
            <SplitText text={"¿Qué pedimos\nhoy?"} />
          </h1>
          <p className="text-body-md md:text-body-lg text-on-surface-variant mb-5 text-center md:text-left text-balance">
            Comida, farmacia, súper y más en 30 min
          </p>
          <Link
            href={ctaHref}
            className="block md:inline-block w-full md:w-fit text-center text-on-primary font-bold py-4 px-8 rounded-full text-body-md"
            style={{
              background:
                "linear-gradient(180deg, var(--color-primary) 0%, color-mix(in srgb, var(--color-primary) 80%, black) 100%)",
              boxShadow:
                "0 6px 16px color-mix(in srgb, var(--color-primary) 38%, transparent)",
            }}
          >
            Explorar comercios →
          </Link>
          {/* Los dos botones de tienda, uno debajo del otro: en el celular
              ocupan el ancho completo y en escritorio quedan apilados a la
              izquierda, del ancho de su texto. */}
          <div className="flex flex-col md:items-start">
            <AppStoreButton />
            <PlayStoreButton />
          </div>
        </div>

        {/* Ilustración — solo desktop */}
        <div className="hidden md:flex items-center justify-center">
          <HeroIllustration />
        </div>
      </div>

      {/* Tiles */}
      <div className="w-full grid grid-cols-2 md:grid-cols-3 gap-3 md:gap-4">
        <Link
          href="/sumate-comercio"
          className="bg-surface-container-lowest rounded-2xl p-4 md:p-5 shadow-card block"
        >
          <div
            className="size-10 rounded-full flex items-center justify-center mb-3"
            style={{ background: "var(--marketing-peach-soft)" }}
          >
            <Store className="size-5 text-primary" />
          </div>
          <p className="text-body-md font-bold text-on-surface">
            Comercios{" "}
            <span className="text-primary">→</span>
          </p>
          <p className="text-body-sm text-on-surface-variant">Sumá tu local</p>
        </Link>
        <Link
          href="/sumate-rider"
          className="bg-surface-container-lowest rounded-2xl p-4 md:p-5 shadow-card block"
        >
          <div className="size-10 rounded-full bg-tertiary-container flex items-center justify-center mb-3">
            <Bike className="size-5 text-tertiary" />
          </div>
          <p className="text-body-md font-bold text-on-surface">
            Repartidores{" "}
            <span className="text-tertiary">→</span>
          </p>
          <p className="text-body-sm text-on-surface-variant">
            Trabajá con nosotros
          </p>
        </Link>
        {/* Prueba social: fila propia en mobile, tercera tile en desktop */}
        <div className="col-span-2 md:col-span-1 flex items-center justify-center md:justify-start gap-3 md:bg-surface-container-lowest md:rounded-2xl md:p-5 md:shadow-card">
          <div className="flex -space-x-2 shrink-0">
            {(
              [
                { i: "MA", bg: "#ea580c" },
                { i: "JP", bg: "#006493" },
                { i: "LU", bg: "#5a4137" },
              ] as const
            ).map((a) => (
              <div
                key={a.i}
                className="size-8 rounded-full border-2 border-background flex items-center justify-center text-[10px] font-bold text-white"
                style={{ background: a.bg }}
              >
                {a.i}
              </div>
            ))}
          </div>
          <p className="text-body-sm text-on-surface-variant">
            200+ vecinos ya pidieron
          </p>
        </div>
      </div>

      {/* Login */}
      <p className="text-body-sm text-center text-on-surface-variant">
        ¿Ya tenés cuenta?{" "}
        <Link href={loginHref} className="text-primary font-semibold">
          Iniciá sesión
        </Link>
      </p>
    </section>
  );
}

/* ────────────────────────────── STATS BAR ────────────────────────────── */

function StatsBar() {
  const stats = [
    { value: "30 min", label: "Tiempo promedio" },
    { value: "8+", label: "Comercios locales" },
    { value: "100%", label: "Repartidores locales" },
  ];
  return (
    <section className="border-y border-outline-variant/40 bg-surface-container-low/60">
      <div className="max-w-7xl mx-auto px-4 md:px-8 py-8 grid grid-cols-3 gap-6">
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

/**
 * La fila de logos: los comercios reales que ya se pueden pedir.
 *
 * Va justo después de la barra de números a propósito. Ahí dice "8+ comercios
 * locales", que es una abstracción; el logo de la pizzería por cuya puerta la
 * persona pasa todos los días, no. Es la prueba más barata de que Piki no es
 * una promesa.
 *
 * Cada logo entra directo a la carta del comercio, sin pedir registro en el
 * medio: se puede mirar el menú y los precios sin cuenta, y la cuenta se pide
 * recién al confirmar. Ver el producto antes de dar el mail convierte mejor que
 * al revés. (Las tarjetas de rubro de más abajo sí mandan a registro cuando no
 * hay sesión; eso viene del modelo de lista de espera y no se toca acá.)
 *
 * Si no hay ninguno con logo, la sección no se dibuja: media fila queda peor
 * que ninguna.
 */
function ComerciosConLogo({
  comercios,
}: {
  comercios: { slug: string; name: string; logo_url: string }[];
}) {
  if (comercios.length === 0) return null;

  return (
    <section className="max-w-7xl mx-auto px-4 md:px-8 pt-14 pb-4 md:pt-20 md:pb-8">
      <Reveal>
        <h2 className="text-headline-md md:text-headline-lg font-bold text-center mb-2">
          Ya podés pedir acá
        </h2>
      </Reveal>
      <Reveal delay={80}>
        <p className="text-body-sm text-on-surface-variant text-center mb-8">
          Tocá cualquiera y mirá la carta. No hace falta cuenta para mirar.
        </p>
      </Reveal>

      <div className="flex flex-wrap items-start justify-center gap-x-5 gap-y-6 md:gap-x-10">
        {comercios.map((c, i) => (
          <Reveal key={c.slug} delay={i * 60}>
            <Link
              href={`/comercio/${c.slug}`}
              className="piki-pressable group flex w-20 md:w-24 flex-col items-center gap-2 text-center"
            >
              {/* El logo va redondo aunque el archivo sea cuadrado: object-cover
                  recorta al círculo sin deformarlo. El borde y el fondo claro
                  evitan que un logo de fondo blanco se desvanezca en la página. */}
              <span className="relative size-20 md:size-24 shrink-0 rounded-full overflow-hidden bg-surface-container-lowest border border-outline-variant/60 shadow-card transition-transform duration-200 group-hover:scale-105">
                <Image
                  src={c.logo_url}
                  alt={`Logo de ${c.name}`}
                  fill
                  sizes="96px"
                  className="object-cover"
                />
              </span>
              <span className="text-label-lg font-semibold text-on-surface leading-tight line-clamp-2">
                {c.name}
              </span>
            </Link>
          </Reveal>
        ))}
      </div>
    </section>
  );
}

function Categories() {
  const cats = [
    { name: "Restaurantes", slug: "comida", Icon: Pizza, color: "bg-orange-200 text-orange-800" },
    { name: "Cafe & Deli", slug: "cafe-deli", Icon: Coffee, color: "bg-amber-100 text-amber-900" },
    { name: "Farmacia", slug: "farmacia", Icon: Pill, color: "bg-emerald-200 text-emerald-800" },
    { name: "Súper", slug: "super", Icon: ShoppingBag, color: "bg-amber-200 text-amber-800" },
    { name: "Bebidas", slug: "bebidas", Icon: Beer, color: "bg-yellow-200 text-yellow-800" },
    { name: "Mascotas", slug: "mascotas", Icon: Dog, color: "bg-blue-200 text-blue-800" },
    { name: "Florería", slug: "floreria", Icon: Flower, color: "bg-pink-200 text-pink-800" },
    { name: "Regalos", slug: "regalos", Icon: Gift, color: "bg-rose-200 text-rose-800" },
    { name: "Otros", slug: "otros", Icon: Store, color: "bg-purple-200 text-purple-800" },
  ];

  // Mismo criterio que el botón del hero: el rubro abre el catálogo filtrado,
  // haya sesión o no. Se puede mirar todo sin cuenta.
  const catHref = (slug: string) => `/inicio?cat=${slug}`;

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
          en tu ciudad, está en Piki.
        </p>
      </Reveal>
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        {cats.map((c, i) => (
          <Reveal key={c.name} delay={i * 50}>
            <Link
              href={catHref(c.slug)}
              className="group block bg-surface-container-lowest rounded-2xl p-5 shadow-card hover:-translate-y-1 transition-transform border border-outline-variant/30"
            >
              <div
                className={`size-14 rounded-2xl ${c.color} flex items-center justify-center mb-3 group-hover:scale-110 transition-transform`}
              >
                <c.Icon className="size-7" />
              </div>
              <p className="text-body-md font-bold">{c.name}</p>
              <p className="text-label-md text-on-surface-variant mt-1">
                Ver todos →
              </p>
            </Link>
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
      Icon: ShoppingBag,
    },
    {
      n: "02",
      title: "Armá tu pedido",
      desc: "Sumá productos al carrito y pagá con tarjeta o en efectivo.",
      Icon: Wallet,
    },
    {
      n: "03",
      title: "Recibilo en tu casa",
      desc: "Un rider local te lo lleva en 30 minutos. Seguís el pedido en vivo.",
      Icon: Bike,
    },
  ];
  return (
    <section id="como-funciona" className="py-20 bg-primary-container/12 border-y border-primary-container/30">
      <div className="max-w-7xl mx-auto px-4 md:px-8">
        <Reveal>
          <h2 className="text-headline-lg md:text-headline-xl font-bold text-center mb-16">
            Pedir es facilísimo.
          </h2>
        </Reveal>
        <div className="grid md:grid-cols-3 gap-10 md:gap-8 relative">
          <div
            aria-hidden
            className="hidden md:block absolute top-6 left-[16.6%] right-[16.6%] h-px"
            style={{
              backgroundImage:
                "linear-gradient(to right, var(--color-outline-variant) 50%, transparent 50%)",
              backgroundSize: "12px 1px",
            }}
          />
          {steps.map((s, i) => (
            <Reveal key={s.n} delay={i * 120}>
              <div className="text-center md:text-left">
                <div className="flex items-center justify-center md:justify-start gap-3 mb-4">
                  <span className="text-headline-md text-primary">
                    {s.n}
                  </span>
                  <s.Icon className="size-6 text-primary" />
                </div>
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

/* ────────────────────────────── FOR BUSINESSES ────────────────────────────── */

function ForBusinesses() {
  const benefits = [
    "0% de comisión: cobrás el precio que cargás",
    "Los pagos online van directo a tu Mercado Pago",
    "Panel para gestionar menú, pedidos y horarios",
    "Soporte humano local",
  ];
  return (
    <section
      id="comercios"
      className="bg-primary-container/12 border-y border-primary-container/30 py-20"
    >
      <div className="max-w-7xl mx-auto px-4 md:px-8 grid md:grid-cols-2 gap-12 items-center">
        <Reveal>
          <div>
            <span className="inline-block bg-primary/10 text-primary text-label-md font-bold px-3 py-1 rounded-full mb-3">
              Para comercios
            </span>
            <h2 className="text-headline-lg md:text-headline-xl font-bold mb-4 leading-tight">
              Vendé más,{" "}
              <span className="text-primary">sin pagar de más.</span>
            </h2>
            <p className="text-body-lg text-on-surface-variant mb-8 max-w-md">
              Una alternativa local a las apps grandes. Cobrás el precio que
              cargás y los pagos online van directo a tu Mercado Pago.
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
              href="/sumate-comercio"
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
        <p className="text-label-md opacity-70 flex items-center gap-1.5">
          <Bell className="size-3.5" />
          Nuevo pedido
        </p>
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
            <span className="inline-block bg-tertiary/10 text-tertiary text-label-md font-bold px-3 py-1 rounded-full mb-3">
              Para repartidores
            </span>
            <h2 className="text-headline-lg md:text-headline-xl font-bold mb-4 leading-tight">
              Trabajá cuando quieras,{" "}
              <span className="text-tertiary">en tu propio barrio.</span>
            </h2>
            <p className="text-body-lg text-on-surface-variant mb-8 max-w-md">
              Vos elegís los horarios. Cobrás por entrega. Movete por tu ciudad
              con tu moto, bici o auto.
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
              href="/sumate-rider"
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
        <p className="text-label-md opacity-70 flex items-center gap-1.5">
          <Bike className="size-3.5" />
          Entrega completada
        </p>
        <p className="text-body-sm font-bold">+$1.800 cobrados</p>
      </div>
    </div>
  );
}

/* ────────────────────────────── COVERAGE ────────────────────────────── */

function Coverage({
  cityNames,
  proximas,
}: {
  cityNames: string[];
  proximas: string[];
}) {
  return (
    <section className="py-20">
      <div className="max-w-7xl mx-auto px-4 md:px-8 grid md:grid-cols-2 gap-12 items-center">
        <Reveal>
          <div>
            <h2 className="text-headline-lg md:text-headline-xl font-bold mb-4 leading-tight">
              Ya estamos en {joinNatural(cityNames)}.{" "}
              <span className="text-primary">
                {proximas.length > 0
                  ? `Estamos abriendo en ${joinNatural(proximas)}.`
                  : "Pronto, más ciudades."}
              </span>
            </h2>
            <p className="text-body-lg text-on-surface-variant mb-6">
              Cubrimos el centro y la mayoría de los barrios. Si tu casa todavía
              no entra, escribinos y te contamos cuándo llegamos a tu zona.
            </p>
            <Link
              href="/contacto"
              className="inline-flex bg-primary text-on-primary font-bold px-6 py-3 rounded-full text-body-sm"
            >
              Escribinos
            </Link>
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
        <p className="text-[9px] font-black uppercase mt-0.5">Piki</p>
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
              <span className="text-on-primary underline decoration-on-primary/60 decoration-2 underline-offset-4">más rápido.</span>
            </h2>
            <p className="relative text-body-lg opacity-90 max-w-xl mx-auto mb-8">
              Empezá ahora — sin descargas, sin esperas. Funciona en tu
              navegador y se instala como app.
            </p>
            <div className="relative flex flex-col sm:flex-row gap-3 justify-center">
              <Link
                href="/registro?tipo=cliente"
                className="inline-flex items-center justify-center gap-2 bg-on-primary text-primary font-bold px-7 py-4 rounded-full text-body-md hover:opacity-95"
              >
                Crear cuenta
                <ChevronRight className="size-4" />
              </Link>
              <Link
                href="/sumate-comercio"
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

