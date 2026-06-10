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
import { getBusinessBySlug, getBusinessMenu } from "@/lib/queries";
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
  return {
    title: `${business.name} · Delivery en Oberá`,
    description:
      business.description ??
      `Pedí en ${business.name} (${cat?.name ?? "comercio"}) y te lo llevamos en 30 minutos.`,
    openGraph: {
      title: `${business.name} en Piki`,
      description: business.description ?? `Delivery rápido en Oberá.`,
      images: business.cover_url ? [business.cover_url] : undefined,
    },
  };
}

export default async function BusinessPage(props: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await props.params;
  // business + user en paralelo (no se dependen).
  const [business, user] = await Promise.all([
    getBusinessBySlug(slug),
    getCurrentUser(),
  ]);
  if (!business) notFound();

  // menu y favorites en paralelo: menu necesita business.id, favorites
  // necesita user.id — ambos disponibles acá.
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
  const { categories, products } = menu;
  const isFavorite = Boolean(favRes.data);
  const businessLite = {
    id: business.id,
    name: business.name,
    slug: business.slug,
  };
  const businessCategorySlug = Array.isArray(business.category)
    ? business.category[0]?.slug
    : business.category?.slug;
  const businessCategoryName = Array.isArray(business.category)
    ? business.category[0]?.name
    : business.category?.name;

  const grouped = categories.map((c) => ({
    ...c,
    items: products.filter((p) => p.product_category_id === c.id),
  }));
  const orphan = products.filter((p) => !p.product_category_id);

  return (
    <div>
      <div className="relative h-48 md:h-64 bg-surface-container-high">
        {business.cover_url ? (
          <Image
            src={business.cover_url}
            alt={business.name}
            fill
            sizes="100vw"
            priority
            className="object-cover"
          />
        ) : null}
        <div className="absolute inset-0 bg-gradient-to-t from-on-surface/60 to-transparent" />
        <Link
          href="/inicio"
          className="absolute top-4 left-4 size-10 rounded-full bg-surface-container-lowest/90 backdrop-blur flex items-center justify-center text-on-surface shadow-card"
          aria-label="Volver"
        >
          <ArrowLeft className="size-5" />
        </Link>
        {user && (
          <div className="absolute top-4 right-4">
            <FavoriteButton businessId={business.id} initial={isFavorite} />
          </div>
        )}
      </div>

      <div className="max-w-4xl mx-auto px-4 md:px-8 -mt-10 relative">
        <div className="bg-surface-container-lowest rounded-2xl shadow-card p-5 md:p-6">
          <div className="flex items-start justify-between gap-3 mb-2">
            <div>
              <span className="text-label-md text-primary font-semibold uppercase">
                {businessCategoryName}
              </span>
              <h1 className="text-headline-lg md:text-headline-xl font-bold text-on-surface">
                {business.name}
              </h1>
            </div>
            <span
              className={`px-3 py-1 rounded-full text-label-md font-semibold ${
                business.is_open_now
                  ? "bg-success/15 text-success"
                  : "bg-error-container text-on-error-container"
              }`}
            >
              {business.is_open_now ? "Abierto" : "Cerrado"}
            </span>
          </div>
          {business.description ? (
            <p className="text-body-md text-on-surface-variant mb-4">
              {business.description}
            </p>
          ) : null}
          <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-body-sm text-on-surface-variant">
            {business.rating_avg ? (
              <span className="flex items-center gap-1.5">
                <Star className="size-4 fill-primary text-primary" />
                <span className="font-semibold text-on-surface">
                  {Number(business.rating_avg).toFixed(1)}
                </span>
                <span>({business.rating_count} reseñas)</span>
              </span>
            ) : null}
            {business.avg_prep_time_minutes ? (
              <span className="flex items-center gap-1.5">
                <Clock className="size-4" />
                {business.avg_prep_time_minutes} min
              </span>
            ) : null}
            {business.min_order_amount && business.min_order_amount > 0 ? (
              <span className="flex items-center gap-1.5">
                <Bike className="size-4" />
                Mín. {formatARS(business.min_order_amount)}
              </span>
            ) : null}
            <span className="flex items-center gap-1.5">
              <MapPin className="size-4" />
              {business.street} {business.number ?? ""}, {business.city}
            </span>
          </div>

          {business.return_policy ? (
            <details className="mt-4 group">
              <summary className="flex items-center gap-1.5 cursor-pointer text-body-sm font-semibold text-on-surface list-none">
                <RotateCcw className="size-4 text-primary" />
                Política de cambios
                <ChevronDown className="size-4 text-on-surface-variant transition-transform group-open:rotate-180" />
              </summary>
              <p className="mt-2 text-body-sm text-on-surface-variant whitespace-pre-line">
                {business.return_policy}
              </p>
            </details>
          ) : null}
        </div>

        {/* Sticky category nav — aparece cuando hay 2+ categorías con ítems */}
        <CategoryStickyNav
          categories={grouped
            .filter((c) => c.items.length > 0)
            .map((c) => ({ id: c.id, name: c.name }))}
        />

        <div className="py-8 space-y-8">
          {grouped.map((cat) =>
            cat.items.length === 0 ? null : (
              <section key={cat.id} id={`cat-${cat.id}`}>
                <h2 className="text-headline-md font-semibold text-on-surface mb-3">
                  {cat.name}
                </h2>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {cat.items.map((p) => (
                    <ProductCard
                      key={p.id}
                      product={p}
                      business={businessLite}
                      categorySlug={businessCategorySlug}
                      isOpen={business.is_open_now ?? false}
                    />
                  ))}
                </div>
              </section>
            ),
          )}
          {orphan.length > 0 && (
            <section>
              <h2 className="text-headline-md font-semibold text-on-surface mb-3">
                Otros productos
              </h2>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {orphan.map((p) => (
                  <ProductCard
                    key={p.id}
                    product={p}
                    business={businessLite}
                    categorySlug={businessCategorySlug}
                    isOpen={business.is_open_now ?? false}
                  />
                ))}
              </div>
            </section>
          )}
          {products.length === 0 && (
            <p className="text-body-md text-on-surface-variant text-center py-12">
              Este comercio todavía no cargó su catálogo.
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
