import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import {
  ArrowLeft,
  Star,
  Clock,
  Bike,
  MapPin,
  RotateCcw,
  ChevronDown,
} from "@/components/icons";
import { ProductCard } from "@/components/product-card";
import { getBusinessBySlug, getBusinessMenu, getPreLaunchMode } from "@/lib/queries";
import { proximoHorario } from "@/lib/horario";
import { formatARS } from "@/lib/utils";
import { createClient } from "@/lib/supabase/server";
import { getCurrentUser } from "@/lib/supabase/auth";
import { FavoriteButton } from "@/app/(app)/favoritos/favorite-button";
import { CategoryStickyNav } from "@/components/category-sticky-nav";

export async function generateMetadata(props: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await props.params;
  const business = await getBusinessBySlug(slug);
  if (!business) return { title: "Comercio no encontrado" };
  const cat = Array.isArray(business.category)
    ? business.category[0]
    : business.category;
  const cityLabel = business.city ?? "tu ciudad";
  return {
    title: `${business.name} · Delivery en ${cityLabel}`,
    description:
      business.description ??
      `Pedí en ${business.name} (${cat?.name ?? "comercio"}) y te lo llevamos en 30 minutos.`,
    openGraph: {
      title: `${business.name} en Piki`,
      description: business.description ?? `Delivery rápido en ${cityLabel}.`,
      images: business.cover_url ? [business.cover_url] : undefined,
    },
  };
}

export default async function BusinessPage(props: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await props.params;
  const [business, user] = await Promise.all([
    getBusinessBySlug(slug),
    getCurrentUser(),
  ]);
  if (!business) notFound();

  // El pre-lanzamiento es el de la ciudad DEL COMERCIO, no el de la cookie del
  // visitante. Con la cookie se podía abrir por link directo un comercio de una
  // ciudad todavía no lanzada y verlo "Abierto", armar el pedido, y recién
  // rebotar en el checkout — y al revés, alguien parado en una ciudad sin
  // lanzar veía "Próximamente" en comercios que sí están operando.
  // cityRef es el join con la tabla cities; business.city es la columna de
  // texto con el nombre. Antes el join se llamaba igual que la columna y la
  // pisaba, así que el nombre de la ciudad se perdía y el título de la página
  // salía "Delivery en [object Object]".
  const businessCity = Array.isArray(business.cityRef)
    ? business.cityRef[0]
    : business.cityRef;
  const preLaunch = businessCity
    ? businessCity.is_pre_launch
    : await getPreLaunchMode(null);

  const supabase = await createClient();
  const [menu, favRes] = await Promise.all([
    getBusinessMenu(business.id),
    user
      ? supabase
          .from("favorites")
          .select("user_id")
          .eq("user_id", user.id)
          .eq("business_id", business.id)
          .maybeSingle()
      : Promise.resolve({ data: null }),
  ]);
  const { categories, products, productOptions } = menu;
  const isFavorite = Boolean(favRes.data);
  // Sin cuenta MP propia ni excepción de plataforma, el comercio no puede
  // cobrar todavía — se lo trata igual que un comercio en pre-lanzamiento.
  // Un comercio pausado a mano desde el panel (no responde, no está atento a
  // los pedidos) se trata igual, aunque sí pueda cobrar.
  const comingSoon =
    preLaunch ||
    Boolean(business.admin_paused) ||
    !(business.mp_user_id || business.settles_via_platform);
  // minOrderAmount viaja al carrito para poder avisar cuánto falta antes de
  // llegar al checkout (ver CartBusiness en cart-store.ts).
  const businessLite = {
    id: business.id,
    name: business.name,
    slug: business.slug,
    minOrderAmount:
      business.min_order_amount != null ? Number(business.min_order_amount) : null,
  };
  const businessCategorySlug = Array.isArray(business.category)
    ? business.category[0]?.slug
    : business.category?.slug;
  const businessCategoryName = Array.isArray(business.category)
    ? business.category[0]?.name
    : business.category?.name;

  // "¿Llego a pedir?" / "¿Me conviene esperar?" — la misma línea que ya muestra
  // la tarjeta del inicio. Para un comercio que todavía no abrió no aplica: no
  // se le puede pedir nada, y prometer una hora sería mentira.
  const horario = comingSoon
    ? null
    : proximoHorario(business.hours, Boolean(business.is_open_now));

  const grouped = categories.map((c) => ({
    ...c,
    items: products.filter((p) => p.product_category_id === c.id),
  }));
  const orphan = products.filter((p) => !p.product_category_id);
  const hasProducts = products.length > 0;

  return (
    <div className="min-h-dvh bg-surface-container-lowest">
      {/* ── Hero ── */}
      <div className="relative h-56 md:h-72 bg-surface-container-high overflow-hidden">
        {business.cover_url ? (
          <Image
            src={business.cover_url}
            alt={business.name}
            fill
            sizes="100vw"
            priority
            className="object-cover animate-hero-zoom"
          />
        ) : (
          <div className="absolute inset-0 bg-gradient-to-br from-primary/30 to-primary/10 flex items-center justify-center">
            <span className="text-[8rem] font-black text-primary/20 select-none">
              {business.name[0]}
            </span>
          </div>
        )}
        {/* Gradient overlay */}
        <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/20 to-transparent" />

        {/* Back button */}
        <Link
          href="/inicio"
          className="absolute top-safe-4 left-4 size-10 rounded-full bg-black/40 backdrop-blur-sm border border-white/20 flex items-center justify-center text-white shadow-lg hover:bg-black/60 transition-colors"
          aria-label="Volver"
        >
          <ArrowLeft className="size-5" />
        </Link>

        {/* Favorite */}
        {user && (
          <div className="absolute top-safe-4 right-4">
            <FavoriteButton businessId={business.id} initial={isFavorite} />
          </div>
        )}

        {/* Nombre encima del hero (bottom) */}
        <div className="absolute bottom-0 left-0 right-0 px-4 pb-5">
          <span className="text-white/80 text-label-md font-semibold uppercase tracking-wide">
            {businessCategoryName}
          </span>
          <h1 className="text-white font-black text-headline-lg md:text-headline-xl leading-tight drop-shadow-lg">
            {business.name}
          </h1>
        </div>
      </div>

      {/* ── Info card — slide up sobre el hero ── */}
      <div className="max-w-4xl mx-auto">
        <div className="animate-slide-up bg-surface-container-lowest rounded-t-3xl -mt-5 relative z-10 shadow-[0_-4px_20px_rgba(0,0,0,0.08)] px-5 pt-5 pb-4">
          {/* Estado + stats */}
          <div className="flex items-center justify-between gap-3 mb-4">
            <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
              {business.rating_avg ? (
                <span className="flex items-center gap-1.5 text-body-sm">
                  <Star className="size-4 fill-amber-400 text-amber-400" />
                  <span className="font-bold text-on-surface">
                    {Number(business.rating_avg).toFixed(1)}
                  </span>
                  <span className="text-on-surface-variant">
                    ({business.rating_count})
                  </span>
                </span>
              ) : null}
              {business.avg_prep_time_minutes ? (
                <span className="flex items-center gap-1.5 text-body-sm text-on-surface-variant">
                  <Clock className="size-4 text-primary" />
                  {business.avg_prep_time_minutes} min
                </span>
              ) : null}
              {business.min_order_amount && business.min_order_amount > 0 ? (
                <span className="flex items-center gap-1.5 text-body-sm text-on-surface-variant">
                  <Bike className="size-4 text-primary" />
                  Mín. {formatARS(business.min_order_amount)}
                </span>
              ) : null}
              <span className="flex items-center gap-1.5 text-body-sm text-on-surface-variant">
                <MapPin className="size-4 text-primary" />
                {business.street} {business.number ?? ""}
              </span>
              {horario ? (
                <span
                  className={`flex items-center gap-1.5 text-body-sm font-semibold ${
                    horario.tipo === "cierra"
                      ? "text-success"
                      : "text-on-surface"
                  }`}
                >
                  <Clock className="size-4" />
                  {horario.tipo === "cierra"
                    ? `Abierto hasta las ${horario.hora}`
                    : horario.tipo === "abre"
                      ? `Abre a las ${horario.hora}`
                      : `Abre mañana a las ${horario.hora}`}
                </span>
              ) : null}
            </div>
            <span
              className={`shrink-0 px-3 py-1.5 rounded-full text-label-md font-bold ${
                business.is_open_now && !comingSoon
                  ? "bg-success-container text-on-success-container"
                  : comingSoon
                    ? "bg-primary/15 text-primary"
                    : "bg-error-container text-on-error-container"
              }`}
            >
              {business.is_open_now && !comingSoon
                ? business.solo_encargo
                  ? "Por encargo"
                  : "Abierto"
                : comingSoon
                  ? "Próximamente"
                  : "Cerrado"}
            </span>
          </div>

          {/* Un comercio por encargo figura tomando pedidos, pero no entrega
              ya. Decirlo acá evita que el cliente arme el carrito esperando la
              comida en 40 minutos y se entere en el checkout. */}
          {business.solo_encargo && business.is_open_now && !comingSoon && (
            <p className="text-body-sm text-on-surface mb-3">
              Toma el pedido ahora y lo entrega{" "}
              {business.entrega_desde ? (
                <strong>
                  a partir de las {String(business.entrega_desde).slice(0, 5)}
                </strong>
              ) : (
                "más tarde"
              )}
              . Elegís la hora al confirmar.
            </p>
          )}

          {/* Descripción */}
          {business.description ? (
            <p className="text-body-sm text-on-surface-variant mb-3 leading-relaxed">
              {business.description}
            </p>
          ) : null}

          {/* Política de cambios */}
          {business.return_policy ? (
            <details className="group">
              <summary className="flex items-center gap-1.5 cursor-pointer text-body-sm font-semibold text-on-surface list-none select-none">
                <RotateCcw className="size-4 text-primary shrink-0" />
                Política de cambios y devoluciones
                <ChevronDown className="size-4 text-on-surface-variant ml-auto transition-transform duration-200 group-open:rotate-180" />
              </summary>
              <p className="mt-2 text-body-sm text-on-surface-variant whitespace-pre-line pl-6 pb-1">
                {business.return_policy}
              </p>
            </details>
          ) : null}
        </div>

        {/* ── Sticky nav de categorías ── */}
        <CategoryStickyNav
          categories={grouped
            .filter((c) => c.items.length > 0)
            .map((c) => ({ id: c.id, name: c.name }))}
        />

        {/* ── Catálogo de productos ── */}
        <div className="px-4 md:px-6 pb-10">
          {!hasProducts && (
            <p className="text-body-md text-on-surface-variant text-center py-16">
              Este comercio todavía no cargó su catálogo.
            </p>
          )}

          <div className="space-y-3 pt-4">
            {grouped.map((cat, catIdx) =>
              cat.items.length === 0 ? null : (
                <details
                  key={cat.id}
                  id={`cat-${cat.id}`}
                  open={catIdx === 0}
                  className="group animate-fade-up"
                  style={{ animationDelay: `${catIdx * 60}ms` }}
                >
                  <summary className="flex items-center justify-between gap-2 cursor-pointer list-none py-2 select-none">
                    <h2 className="text-headline-md font-black text-on-surface">
                      {cat.name}
                      <span className="ml-2 text-body-sm font-semibold text-on-surface-variant">
                        ({cat.items.length})
                      </span>
                    </h2>
                    <ChevronDown className="size-5 text-on-surface-variant shrink-0 transition-transform duration-200 group-open:rotate-180" />
                  </summary>
                  <div className="divide-y divide-outline-variant/40">
                    {cat.items.map((p, pIdx) => (
                      <div
                        key={p.id}
                        className="animate-fade-up"
                        style={{
                          animationDelay: `${Math.min(pIdx, 6) * 40 + 80}ms`,
                          opacity: 0,
                        }}
                      >
                        <ProductCard
                          product={p}
                          business={businessLite}
                          categorySlug={businessCategorySlug}
                          isOpen={(business.is_open_now ?? false) && !comingSoon}
                          optionGroups={productOptions[p.id]}
                        />
                      </div>
                    ))}
                  </div>
                </details>
              ),
            )}

            {orphan.length > 0 && (
              <details open={grouped.every((c) => c.items.length === 0)} className="group">
                <summary className="flex items-center justify-between gap-2 cursor-pointer list-none py-2 select-none">
                  <h2 className="text-headline-md font-black text-on-surface">
                    Otros productos
                    <span className="ml-2 text-body-sm font-semibold text-on-surface-variant">
                      ({orphan.length})
                    </span>
                  </h2>
                  <ChevronDown className="size-5 text-on-surface-variant shrink-0 transition-transform duration-200 group-open:rotate-180" />
                </summary>
                <div className="divide-y divide-outline-variant/40">
                  {orphan.map((p, pIdx) => (
                    <div
                      key={p.id}
                      className="animate-fade-up"
                      style={{ animationDelay: `${Math.min(pIdx, 6) * 40 + 80}ms`, opacity: 0 }}
                    >
                      <ProductCard
                        product={p}
                        business={businessLite}
                        categorySlug={businessCategorySlug}
                        isOpen={(business.is_open_now ?? false) && !comingSoon}
                        optionGroups={productOptions[p.id]}
                      />
                    </div>
                  ))}
                </div>
              </details>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
