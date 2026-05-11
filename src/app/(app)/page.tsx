import { Suspense } from "react";
import { TopBar } from "@/components/layout/top-bar";
import { CategoryPills } from "@/components/category-pills";
import { BusinessCard } from "@/components/business-card";
import { Search } from "@/components/icons";
import { getCategories, getBusinesses } from "@/lib/queries";

export default async function HomePage(props: {
  searchParams: Promise<{ cat?: string }>;
}) {
  const { cat } = await props.searchParams;

  return (
    <div>
      <TopBar />
      <div className="px-4 md:px-12 pb-6 md:pt-6">
        <div className="relative max-w-xl">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 size-5 text-on-surface-variant" />
          <input
            type="search"
            placeholder="¿Qué vas a pedir hoy?"
            className="w-full bg-surface-container-lowest border border-outline-variant/60 focus:border-primary focus:outline-none rounded-xl pl-10 pr-4 py-3 text-body-md placeholder:text-on-surface-variant/60 shadow-card"
          />
        </div>
      </div>

      <section className="px-4 md:px-12 mb-8">
        <Suspense fallback={<CategoriesSkeleton />}>
          <Categories active={cat} />
        </Suspense>
      </section>

      <section className="px-4 md:px-12">
        <h2 className="text-headline-md md:text-headline-lg font-semibold text-on-surface mb-4">
          {cat ? "Resultados" : "Comercios destacados en Oberá"}
        </h2>
        <Suspense fallback={<BusinessesSkeleton />}>
          <Businesses categorySlug={cat} />
        </Suspense>
      </section>
    </div>
  );
}

async function Categories({ active }: { active?: string }) {
  const categories = await getCategories();
  return <CategoryPills categories={categories} active={active} />;
}

async function Businesses({ categorySlug }: { categorySlug?: string }) {
  const businesses = await getBusinesses({ categorySlug });
  if (businesses.length === 0) {
    return (
      <p className="text-body-md text-on-surface-variant py-12 text-center">
        No encontramos comercios en esta categoría todavía.
      </p>
    );
  }
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4 md:gap-6">
      {businesses.map((b) => (
        <BusinessCard
          key={b.id}
          slug={b.slug}
          name={b.name}
          coverUrl={b.cover_url}
          category={b.category?.name}
          ratingAvg={b.rating_avg}
          ratingCount={b.rating_count}
          prepTimeMin={b.avg_prep_time_minutes}
          minOrderAmount={b.min_order_amount}
          isOpen={b.is_open_now}
        />
      ))}
    </div>
  );
}

function CategoriesSkeleton() {
  return (
    <div className="flex gap-3">
      {Array.from({ length: 6 }).map((_, i) => (
        <div key={i} className="size-14 rounded-full bg-surface-container-high animate-pulse" />
      ))}
    </div>
  );
}

function BusinessesSkeleton() {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
      {Array.from({ length: 6 }).map((_, i) => (
        <div
          key={i}
          className="aspect-[16/11] rounded-2xl bg-surface-container-high animate-pulse"
        />
      ))}
    </div>
  );
}
