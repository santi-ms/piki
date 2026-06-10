import type { Metadata } from "next";
import { Suspense } from "react";
import { TopBar } from "@/components/layout/top-bar";
import { CategoryPills } from "@/components/category-pills";
import { BusinessSearch } from "@/components/business-search";
import { SorteoBanner } from "@/components/sorteo-banner";
import {
  getCategories,
  getBusinesses,
  getMyAddresses,
  getMyFavoriteBusinessIds,
} from "@/lib/queries";
import { getCurrentUser } from "@/lib/supabase/auth";

export const metadata: Metadata = {
  title: "Inicio",
  description:
    "Pedí comida, farmacia, supermercado y más en Oberá. Delivery local en 30 minutos.",
};

export default async function HomePage(props: {
  searchParams: Promise<{ cat?: string }>;
}) {
  const [{ cat }, user, addresses, favIds] = await Promise.all([
    props.searchParams,
    getCurrentUser(),
    getMyAddresses().catch(() => [] as Awaited<ReturnType<typeof getMyAddresses>>),
    getMyFavoriteBusinessIds().catch(() => new Set<string>()),
  ]);

  const defaultAddr = addresses.find((a) => a.is_default) ?? addresses[0];
  const addressDisplay = defaultAddr
    ? `${defaultAddr.street}${defaultAddr.number ? ` ${defaultAddr.number}` : ""}`
    : undefined;

  // El corazón solo tiene sentido logueado (la acción de favorito requiere
  // sesión). Logueado sin favoritos => array vacío (igual mostramos corazón).
  const favoriteIds = user ? Array.from(favIds) : undefined;

  return (
    <div>
      <TopBar address={addressDisplay} />

      <section className="px-4 md:px-12 mb-6 mt-2">
        <Suspense fallback={<CategoriesSkeleton />}>
          <Categories active={cat} />
        </Suspense>
      </section>

      {!cat && <SorteoBanner />}

      <h2 className="px-4 md:px-12 text-headline-md md:text-headline-lg font-semibold text-on-surface mb-4">
        {cat ? "Resultados" : "Comercios destacados en Oberá"}
      </h2>

      <Suspense fallback={<BusinessesSkeleton />}>
        <Businesses categorySlug={cat} favoriteIds={favoriteIds} />
      </Suspense>
    </div>
  );
}

async function Categories({ active }: { active?: string }) {
  const categories = await getCategories();
  return <CategoryPills categories={categories} active={active} />;
}

async function Businesses({
  categorySlug,
  favoriteIds,
}: {
  categorySlug?: string;
  favoriteIds?: string[];
}) {
  const businesses = await getBusinesses({ categorySlug });
  if (businesses.length === 0) {
    return (
      <p className="text-body-md text-on-surface-variant py-12 text-center px-4">
        No encontramos comercios en esta categoría todavía.
      </p>
    );
  }
  return <BusinessSearch businesses={businesses} favoriteIds={favoriteIds} />;
}

function CategoriesSkeleton() {
  return (
    <div className="flex gap-3">
      {Array.from({ length: 6 }).map((_, i) => (
        <div
          key={i}
          className="size-14 rounded-full bg-surface-container-high animate-pulse"
        />
      ))}
    </div>
  );
}

function BusinessesSkeleton() {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 px-4 md:px-12">
      {Array.from({ length: 6 }).map((_, i) => (
        <div
          key={i}
          className="aspect-[16/11] rounded-2xl bg-surface-container-high animate-pulse"
        />
      ))}
    </div>
  );
}
