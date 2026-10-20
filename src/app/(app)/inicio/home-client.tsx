"use client";

import { useDeferredValue, useEffect, useState, useMemo } from "react";
import Link from "next/link";
import Image from "next/image";
import { Search, Store, MapPin } from "@/components/icons";
import { BusinessCard } from "@/components/business-card";
import { categoryIcons } from "@/components/icons";
import { PromoCarousel } from "./promo-carousel";
import { MasPedidos } from "./mas-pedidos";
import { searchByProductServerAction } from "@/components/business-search-action";
import { cn } from "@/lib/utils";
import type { TopProduct } from "@/lib/queries";
import type { FranjaHoraria } from "@/lib/horario";

type Category = { id: string; slug: string; name: string; icon: string | null };

type Business = {
  id: string;
  slug: string;
  name: string;
  description?: string | null;
  cover_url?: string | null;
  logo_url?: string | null;
  category?: { slug: string; name: string } | null;
  rating_avg?: number | null;
  rating_count?: number | null;
  avg_prep_time_minutes?: number | null;
  min_order_amount?: number | null;
  is_open_now?: boolean | null;
  mp_user_id?: number | null;
  settles_via_platform?: boolean | null;
  admin_paused?: boolean | null;
  accepts_cash?: boolean | null;
  sort_order?: number | null;
  solo_encargo?: boolean | null;
  // Postgres lo devuelve como "21:00:00"; la tarjeta lo recorta a "21:00".
  entrega_desde?: string | null;
  // PostgREST devuelve el conteo embebido como products: [{ count: N }].
  products?: { count: number }[] | null;
  hours?: FranjaHoraria[] | null;
};

// Sin cuenta MP propia ni excepción de plataforma, el comercio no puede
// cobrar todavía — se muestra "Próximamente" igual que un comercio en una
// ciudad sin lanzar, aunque tenga el toggle "Abierto" prendido.
const canReceivePayments = (b: Business) =>
  Boolean(b.mp_user_id) || Boolean(b.settles_via_platform);

// Un comercio con el menú vacío (0 productos) no puede recibir pedidos —
// se muestra como "Próximamente" hasta que cargue al menos un producto.
const hasProducts = (b: Business) => (b.products?.[0]?.count ?? 0) > 0;

// Un comercio pausado a mano desde el panel (no responde, no está atento a
// los pedidos) se muestra igual que los anteriores, aunque pueda cobrar y
// tenga menú cargado.
const isPaused = (b: Business) => Boolean(b.admin_paused);

// Disponible para pedir = puede cobrar, tiene productos cargados y no está
// pausado.
const isAvailable = (b: Business) =>
  canReceivePayments(b) && hasProducts(b) && !isPaused(b);

// Peso de un comercio sin sort_order asignado, que son la mayoría. Antes se
// los mandaba al fondo (Infinity), y eso hacía imposible fijar un comercio
// ÚLTIMO: cualquier número, por más alto que fuera, quedaba adelante de los
// que no tenían ninguno. Con un valor intermedio, sort_order chico sube al
// tope y sort_order grande baja al fondo, que es lo que uno espera de una
// perilla de orden manual.
const SORT_ORDER_DEFAULT = 1000;

type SortKey = "rating" | "fastest" | "name";

// Qué vende cada rubro, para la tarjeta grande del mosaico del home. Las
// chicas van solo con nombre: mostrar cuántos locales tiene cada una
// ("1 local") achicaba la oferta en vez de invitarla.
const SUBTITULO_CATEGORIA: Record<string, string> = {
  // El slug sigue siendo 'comida' aunque el rubro se llame Restaurantes: está
  // escrito a mano en la landing y en los textos de SEO, y hay links viejos
  // con ?cat=comida dando vueltas.
  comida: "Pizzas, parrillas, rotiserías y más",
  // Sin "viandas": eso es comida y vive en Restaurantes. Acá va la merienda.
  "cafe-deli": "Cafeterías, pastelerías y churros",
  farmacia: "Venta libre y cuidado personal",
  otros: "Limpieza, verdulería y más",
  super: "El súper hasta tu puerta",
};

export function HomeClient({
  businesses,
  categories,
  favoriteIds,
  preLaunch = false,
  showWelcomeCoupon = false,
  freeDelivery = false,
  freeDeliveryMinSubtotal = null,
  cityName = null,
  sinCiudad = false,
  showRuleta = false,
  topProducts = [],
}: {
  businesses: Business[];
  categories: Category[];
  favoriteIds?: string[];
  preLaunch?: boolean;
  showWelcomeCoupon?: boolean;
  freeDelivery?: boolean;
  freeDeliveryMinSubtotal?: number | null;
  cityName?: string | null;
  /** No hay ciudad elegida todavía: el selector se está por abrir encima. */
  sinCiudad?: boolean;
  showRuleta?: boolean;
  topProducts?: TopProduct[];
}) {
  const favSet = useMemo(() => new Set(favoriteIds ?? []), [favoriteIds]);
  const [q, setQ] = useState("");
  const [activeCategory, setActiveCategory] = useState<string | null>(null);
  const [onlyOpen, setOnlyOpen] = useState(false);
  const [sort, setSort] = useState<SortKey>("rating");
  const dq = useDeferredValue(q);
  const [productMatchIds, setProductMatchIds] = useState<Set<string> | null>(null);

  useEffect(() => {
    const needle = dq.trim();
    // Con menos de 2 letras no se busca. La limpieza de los resultados viejos
    // va en el onChange del input, no acá: setState sincrónico dentro de un
    // efecto encadena renders (react-hooks/set-state-in-effect).
    if (needle.length < 2) return;
    let cancelled = false;
    const t = setTimeout(async () => {
      const ids = await searchByProductServerAction(needle);
      if (!cancelled) setProductMatchIds(new Set(ids));
    }, 250);
    return () => { cancelled = true; clearTimeout(t); };
  }, [dq]);

  // Las categorías que tienen al menos un comercio en esta ciudad. Los chips y
  // las dos tarjetas grandes salen de acá.
  //
  // El orden es el de la base (display_order), que ya viene aplicado desde
  // getCategories. Antes se reordenaba acá por cantidad de comercios, y eso
  // hacía que el mosaico cambiara solo cada vez que entraba o salía un local:
  // el rubro de la tarjeta grande dependía del azar en vez de una decisión.
  const categoriasConLocales = useMemo(() => {
    const conLocales = new Set<string>();
    for (const b of businesses) {
      if (b.category) conLocales.add(b.category.slug);
    }
    return categories.filter((c) => conLocales.has(c.slug));
  }, [businesses, categories]);

  // Los rubros que todavía no tienen ningún comercio en esta ciudad. Van en la
  // fila con el cartel de "Próximamente", apagados y sin poder tocarse:
  // mostrarlos cuenta lo que Piki va a ser, pero dejar entrar a una lista vacía
  // es prometer algo que no está.
  //
  // Van DESPUÉS de los disponibles aunque su display_order sea menor. Si se
  // ordenaran todos juntos, "Otros" —que existe y tiene cinco comercios— caía
  // último, detrás de seis rubros vacíos. Lo que se puede pedir primero.
  const categoriasProximamente = useMemo(() => {
    const conLocales = new Set(categoriasConLocales.map((c) => c.slug));
    return categories.filter((c) => !conLocales.has(c.slug));
  }, [categories, categoriasConLocales]);

  // Los comercios con el logo cargado, para la fila de acceso directo.
  //
  // Sale de la MISMA lista que ya tiene la pantalla: no cuesta una consulta
  // más y hereda la ciudad correcta sin pensarlo. Se filtra por isAvailable
  // igual que las tarjetas: un logo que lleva a un comercio al que no se le
  // puede pedir es peor que no mostrarlo. En una ciudad sin lanzar no se
  // muestra ninguno, porque ahí no se le puede pedir a nadie.
  const comerciosConLogo = useMemo(
    () =>
      preLaunch
        ? []
        : businesses
            .filter((b) => b.logo_url && isAvailable(b))
            .map((b) => ({ slug: b.slug, name: b.name, logo: b.logo_url! })),
    [businesses, preLaunch],
  );

  const filtered = useMemo(() => {
    const needle = dq.trim().toLowerCase();
    let list = businesses;

    // Filtrar por categoría activa
    if (activeCategory) {
      list = list.filter((b) => b.category?.slug === activeCategory);
    }

    // Filtrar por búsqueda
    if (needle) {
      list = list.filter((b) => {
        if (b.name.toLowerCase().includes(needle)) return true;
        if (b.description?.toLowerCase().includes(needle)) return true;
        if (b.category?.name?.toLowerCase().includes(needle)) return true;
        if (productMatchIds?.has(b.id)) return true;
        return false;
      });
    }

    if (onlyOpen) list = list.filter((b) => b.is_open_now && isAvailable(b));

    list = [...list].sort((a, b) => {
      // Los que pueden cobrar van siempre primero, sin importar el orden
      // elegido — un comercio "Próximamente" mezclado entre los pedibles
      // es una mala primera experiencia.
      const payDiff = Number(isAvailable(b)) - Number(isAvailable(a));
      if (payDiff !== 0) return payDiff;
      // Abiertos primero: un local cerrado ahora no debería figurar arriba de
      // los que están abiertos, aunque tenga menor sort_order.
      const openDiff = Number(Boolean(b.is_open_now)) - Number(Boolean(a.is_open_now));
      if (openDiff !== 0) return openDiff;
      // Un filtro elegido por el cliente tiene prioridad sobre el orden editorial.
      if (sort === "fastest") {
        const timeDiff = (a.avg_prep_time_minutes ?? Number.MAX_SAFE_INTEGER)
          - (b.avg_prep_time_minutes ?? Number.MAX_SAFE_INTEGER);
        if (timeDiff !== 0) return timeDiff;
      }
      // A igual tiempo, o sin filtro de rapidez, mantenemos el orden editorial.
      // Sin sort_order asignado, peso intermedio: así se puede empujar un
      // comercio al tope (valor chico) o al fondo (valor grande).
      const soA = a.sort_order ?? SORT_ORDER_DEFAULT;
      const soB = b.sort_order ?? SORT_ORDER_DEFAULT;
      if (soA !== soB) return soA - soB;
      if (sort === "rating") {
        const diff = Number(b.rating_avg ?? -1) - Number(a.rating_avg ?? -1);
        if (diff !== 0) return diff;
        return (b.rating_count ?? 0) - (a.rating_count ?? 0);
      }
      return a.name.localeCompare(b.name, "es");
    });

    return list;
  }, [businesses, activeCategory, dq, onlyOpen, sort, productMatchIds]);

  const showingAll = !q && !activeCategory && !onlyOpen;
  // Buscando o dentro de una categoría, las promos y el mosaico se van y el
  // catálogo sube. "Solo abiertos" no cuenta: es un ajuste de la lista, y que
  // el mosaico desaparezca al tocarlo parece un bug.
  const explorando = q.trim().length > 0 || activeCategory !== null;

  return (
    <>
      {/* Barra de búsqueda — visualmente parte del header naranja */}
      <div className="bg-primary px-4 pt-1 pb-4">
        <div className="max-w-5xl mx-auto">
        <div className="relative">
          <Search className="absolute left-4 top-1/2 -translate-y-1/2 size-5 text-on-surface-variant pointer-events-none" />
          <input
            type="search"
            aria-label="Buscar comercios, platos y productos"
            value={q}
            onChange={(e) => {
              const v = e.target.value;
              setQ(v);
              if (v.trim().length < 2) setProductMatchIds(null);
            }}
            placeholder="Comercios, platos y productos"
            className="w-full bg-surface-container-lowest border-none focus:outline-none rounded-full pl-12 pr-4 py-3 text-body-md shadow-lg placeholder:text-on-surface-variant"
          />
        </div>
        </div>
      </div>

      {/* Promos en carrusel: envío gratis, ruleta, cupón. Deslizables, así dos
          promos activas no empujan el catálogo fuera de la pantalla. */}
      {!explorando && (
        <PromoCarousel
          freeDelivery={freeDelivery}
          freeDeliveryMinSubtotal={freeDeliveryMinSubtotal}
          cityName={cityName}
          showWelcomeCoupon={showWelcomeCoupon}
          showRuleta={showRuleta}
        />
      )}

      {/* Mosaico de categorías: la puerta de entrada al catálogo, con la más
          surtida en grande. Al elegir una, el mosaico deja su lugar a los
          chips de abajo, que sirven para cambiar de rubro sin volver. */}
      {!explorando && categoriasConLocales.length > 0 && (
        <section className="px-4 md:px-12 mb-6">
          <div className="max-w-5xl mx-auto">
            <h2 className="text-headline-md font-bold text-on-surface mb-3">
              ¿Qué buscás?
            </h2>
            {/* Dos grandes arriba y el resto en una fila que se corre.
                Antes era una grilla con UNA grande y las demás chicas, y el
                orden lo decidía cuántos locales tenía cada rubro.
                Los dos primeros son los que se buscan por hambre —lo que la
                gente abre Piki para pedir—; el resto son mandados puntuales y
                no necesitan ocupar pantalla. La fila horizontal además aguanta
                que aparezcan rubros nuevos sin empujar todo para abajo. */}
            <div className="grid grid-cols-2 gap-3">
              {categoriasConLocales.slice(0, 2).map((cat) => {
                const Icon = categoryIcons[cat.slug] ?? Store;
                return (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => {
                      setActiveCategory(cat.slug);
                      window.scrollTo({ top: 0 });
                    }}
                    className="bg-surface-container-lowest rounded-2xl shadow-card text-left p-4 flex flex-col gap-3 piki-pressable"
                  >
                    <div className="size-14 rounded-full bg-primary/10 flex items-center justify-center shrink-0">
                      <Icon className="text-primary size-7" />
                    </div>
                    <div className="min-w-0">
                      <p className="text-body-lg font-bold text-on-surface">
                        {cat.name}
                      </p>
                      {SUBTITULO_CATEGORIA[cat.slug] && (
                        <p className="text-label-md text-on-surface-variant mt-0.5 line-clamp-2">
                          {SUBTITULO_CATEGORIA[cat.slug]}
                        </p>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>

            {categoriasConLocales.length + categoriasProximamente.length > 2 && (
              // Se sale del ancho del contenedor con -mx para que la fila
              // llegue a los dos bordes: si el último rubro queda cortado
              // contra el margen, se lee que hay más y se puede correr.
              <div className="overflow-x-auto no-scrollbar -mx-4 md:-mx-12 mt-3">
                <div className="flex gap-3 px-4 md:px-12 min-w-max">
                  {categoriasConLocales.slice(2).map((cat) => {
                    const Icon = categoryIcons[cat.slug] ?? Store;
                    return (
                      <button
                        key={cat.id}
                        type="button"
                        onClick={() => {
                          setActiveCategory(cat.slug);
                          window.scrollTo({ top: 0 });
                        }}
                        className="bg-surface-container-lowest rounded-2xl shadow-card p-3 flex items-center gap-2.5 shrink-0 piki-pressable"
                      >
                        <div className="size-11 rounded-full bg-primary/10 flex items-center justify-center shrink-0">
                          <Icon className="text-primary size-5" />
                        </div>
                        <p className="text-body-md font-bold text-on-surface whitespace-nowrap pr-1">
                          {cat.name}
                        </p>
                      </button>
                    );
                  })}

                  {/* Los que todavía no existen en la ciudad. Es un <div> y no
                      un <button>: no hay nada que abrir, y un botón que no hace
                      nada al tocarlo se lee como que la app se colgó. */}
                  {categoriasProximamente.map((cat) => {
                    const Icon = categoryIcons[cat.slug] ?? Store;
                    return (
                      <div
                        key={cat.id}
                        className="bg-surface-container-lowest/60 border border-dashed border-outline-variant rounded-2xl p-3 flex items-center gap-2.5 shrink-0"
                      >
                        <div className="size-11 rounded-full bg-surface-container-high flex items-center justify-center shrink-0">
                          <Icon className="text-on-surface-variant size-5" />
                        </div>
                        <div className="pr-1">
                          <p className="text-body-md font-bold text-on-surface-variant whitespace-nowrap leading-tight">
                            {cat.name}
                          </p>
                          <p className="text-label-md text-on-surface-variant/80 whitespace-nowrap leading-tight">
                            Próximamente
                          </p>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        </section>
      )}

      {/* Acceso directo por logo. Va debajo del mosaico de rubros: primero
          "qué quiero" y después "ya sé a quién". Es un scroller horizontal y
          no una grilla porque la lista crece sola a medida que los comercios
          cargan su logo, y quince logos apilados serían una pared. */}
      {!explorando && comerciosConLogo.length > 0 && (
        <section className="mb-6">
          <div className="max-w-5xl mx-auto">
            <h2 className="text-headline-md font-bold text-on-surface mb-3 px-4 md:px-12">
              Directo al comercio
            </h2>
            <div className="overflow-x-auto no-scrollbar">
              <div className="flex gap-4 px-4 md:px-12 min-w-max">
                {comerciosConLogo.map((c) => (
                  <Link
                    key={c.slug}
                    href={`/comercio/${c.slug}`}
                    className="piki-pressable flex w-20 flex-col items-center gap-2 text-center shrink-0"
                  >
                    {/* Redondo aunque el archivo sea cuadrado: object-cover
                        recorta al círculo sin deformar. */}
                    <span className="relative size-16 shrink-0 rounded-full overflow-hidden bg-surface-container-lowest border border-outline-variant/60 shadow-card">
                      <Image
                        src={c.logo}
                        alt=""
                        fill
                        sizes="64px"
                        className="object-cover"
                      />
                    </span>
                    <span className="text-label-md font-semibold text-on-surface leading-tight line-clamp-2">
                      {c.name}
                    </span>
                  </Link>
                ))}
              </div>
            </div>
          </div>
        </section>
      )}

      {/* Chips de categoría: el conmutador una vez adentro. Solo rubros con
          comercios en la ciudad — mismos datos que el mosaico. */}
      {explorando && (
        <div className="overflow-x-auto no-scrollbar bg-surface-container-lowest border-b border-outline-variant/60">
          <div className="flex gap-2 px-4 py-3 min-w-max">
            <CategoryChip
              label="Todos"
              isActive={!activeCategory}
              onClick={() => setActiveCategory(null)}
              icon={<Store className="size-4" />}
            />
            {categoriasConLocales.map((cat) => {
              const Icon = categoryIcons[cat.slug] ?? Store;
              return (
                <CategoryChip
                  key={cat.id}
                  label={cat.name}
                  isActive={activeCategory === cat.slug}
                  onClick={() =>
                    setActiveCategory(activeCategory === cat.slug ? null : cat.slug)
                  }
                  icon={<Icon className="size-4" />}
                />
              );
            })}
          </div>
        </div>
      )}

      {/* Lo más pedido: platos reales con foto y precio, de los pedidos de la
          ciudad. Va después del mosaico — primero orientarse, después tentar. */}
      {!explorando && <MasPedidos productos={topProducts} />}

      {/* Filtros + conteo */}
      <div className="bg-surface px-4 py-3">
        <div className="max-w-5xl mx-auto flex items-center gap-2 flex-wrap">
        <span className="text-label-md text-on-surface-variant flex-1 min-w-0">
          {filtered.length} comercio{filtered.length !== 1 ? "s" : ""}
          {activeCategory ? ` en ${categories.find((c) => c.slug === activeCategory)?.name}` : ""}
        </span>
        <div className="flex items-center gap-2">
          <FilterChip active={onlyOpen} onClick={() => setOnlyOpen((v) => !v)}>
            Solo abiertos
          </FilterChip>
          <FilterChip
            active={sort === "fastest"}
            onClick={() => setSort((s) => (s === "fastest" ? "rating" : "fastest"))}
          >
            Más rápidos
          </FilterChip>
        </div>
        </div>
      </div>

      {/* Lista de comercios */}
      <section className="px-4 md:px-12 py-4">
        <div className="max-w-5xl mx-auto">
        {filtered.length === 0 ? (
          businesses.length === 0 && showingAll ? (
            // Dos motivos muy distintos para no tener nada que mostrar, y
            // hasta acá los dos decían lo mismo. Sin ciudad elegida
            // getBusinesses() devuelve [] a propósito, así que al que recién
            // llega —y desde que la portada dejó de pedir cuenta, llega
            // bastante gente— le aparecía "¡Ya casi llegamos!", que dice que
            // Piki todavía no opera en su ciudad. No es eso: es que no sabemos
            // cuál es su ciudad. El selector se abre encima apenas hidrata,
            // pero si tarda o el JS falla, esto es lo único que ve.
            sinCiudad ? (
              <div className="py-12 flex flex-col items-center text-center animate-fade-up">
                <div className="size-24 rounded-full bg-primary/10 flex items-center justify-center mb-5">
                  <MapPin className="size-12 text-primary" />
                </div>
                <h2 className="text-headline-md font-black text-on-surface mb-2">
                  ¿En qué ciudad estás?
                </h2>
                <p className="text-body-md text-on-surface-variant max-w-xs">
                  Elegí tu ciudad y te mostramos los comercios que reparten ahí.
                </p>
              </div>
            ) : (
            <div className="py-12 flex flex-col items-center text-center animate-fade-up">
              <div className="size-24 rounded-full bg-primary/10 flex items-center justify-center mb-5">
                <Store className="size-12 text-primary" />
              </div>
              <h2 className="text-headline-md font-black text-on-surface mb-2">
                ¡Ya casi llegamos!
              </h2>
              <p className="text-body-md text-on-surface-variant mb-8 max-w-xs">
                Los primeros comercios de tu ciudad están por abrir. Guardá el link y volvé pronto.
              </p>
              <Link
                href="/sumate-comercio"
                className="inline-block bg-primary text-on-primary px-8 py-3.5 rounded-full font-bold shadow-floating"
              >
                ¿Tenés un comercio? Sumate
              </Link>
            </div>
            )
          ) : (
            <div className="py-16 text-center">
              <p className="text-body-md text-on-surface-variant">
                {q
                  ? `No encontramos nada para "${q}".`
                  : "No hay comercios con esos filtros."}
              </p>
            </div>
          )
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-0 sm:gap-4 divide-y divide-outline-variant/40 sm:divide-y-0">
            {filtered.map((b, i) => (
              <BusinessCard
                key={b.id}
                slug={b.slug}
                name={b.name}
                coverUrl={b.cover_url}
                logoUrl={b.logo_url}
                category={b.category?.name ?? undefined}
                ratingAvg={b.rating_avg}
                ratingCount={b.rating_count}
                prepTimeMin={b.avg_prep_time_minutes}
                minOrderAmount={b.min_order_amount}
                isOpen={Boolean(b.is_open_now)}
                preLaunch={preLaunch || !isAvailable(b)}
                businessId={favoriteIds !== undefined ? b.id : undefined}
                isFavorite={favSet.has(b.id)}
                listIndex={i}
                mpOnly={b.accepts_cash === false}
                hours={b.hours}
                soloEncargo={Boolean(b.solo_encargo)}
                entregaDesde={
                  b.entrega_desde ? String(b.entrega_desde).slice(0, 5) : null
                }
              />
            ))}
          </div>
        )}

        {/* Card pre-launch / crecimiento */}
        <div
          className="mt-8 mb-4 bg-surface-container-lowest rounded-2xl p-5 shadow-card text-center max-w-lg mx-auto animate-slide-up"
          style={{ animationDelay: "300ms" }}
        >
          {preLaunch ? (
            <>
              <p className="text-body-md font-bold text-on-surface mb-1">
                ¡Muy pronto abrimos!
              </p>
              <p className="text-body-sm text-on-surface-variant mb-4">
                Ya podés explorar los comercios. En breve vas a poder hacer tu primer pedido desde acá.
              </p>
              <Link
                href="/sumate-comercio"
                className="inline-block px-5 py-2.5 rounded-full bg-primary text-on-primary text-label-md font-bold"
              >
                ¿Tenés un comercio? Sumate
              </Link>
            </>
          ) : (
            <>
              <p className="text-body-md font-bold text-on-surface mb-1">
                ¡Estamos creciendo!
              </p>
              <p className="text-body-sm text-on-surface-variant mb-4">
                Más comercios locales se suman cada semana. ¿Querés ver tu local aquí?
              </p>
              <div className="flex flex-col sm:flex-row gap-2 justify-center items-center">
                <Link
                  href="/sumate-comercio"
                  className="px-5 py-2.5 rounded-full bg-primary text-on-primary text-label-md font-bold"
                >
                  Sumate gratis
                </Link>
                <Link
                  href="/contacto"
                  className="px-5 py-2.5 rounded-full border border-outline-variant text-label-md font-semibold text-on-surface-variant hover:border-outline transition-colors"
                >
                  Recomendar un comercio
                </Link>
              </div>
            </>
          )}
        </div>
        </div>
      </section>
    </>
  );
}

function CategoryChip({
  label,
  isActive,
  onClick,
  icon,
}: {
  label: string;
  isActive: boolean;
  onClick: () => void;
  icon: React.ReactNode;
}) {
  return (
    <button
      type="button"
      aria-pressed={isActive}
      onClick={onClick}
      className={cn(
        "min-h-11 flex items-center gap-1.5 px-3.5 py-2 rounded-full text-label-md font-semibold whitespace-nowrap transition-colors shrink-0",
        isActive
          ? "bg-primary text-on-primary"
          : "bg-surface-container text-on-surface-variant hover:bg-surface-container-high border border-outline-variant",
      )}
    >
      {icon}
      {label}
    </button>
  );
}

function FilterChip({
  active,
  onClick,
  children,
}: {
  active: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onClick}
      className={cn(
        "min-h-11 px-3.5 py-1.5 rounded-full text-label-md font-semibold transition-colors border",
        active
          ? "bg-primary text-on-primary border-primary"
          : "bg-surface-container-lowest text-on-surface-variant border-outline-variant hover:border-outline",
      )}
    >
      {children}
    </button>
  );
}
