"use client";

import { useDeferredValue, useEffect, useState, useMemo } from "react";
import Link from "next/link";
import { Search } from "@/components/icons";
import { BusinessCard } from "@/components/business-card";
import { categoryIcons, Store } from "@/components/icons";
import { SorteoBanner } from "@/components/sorteo-banner";
import { searchByProductServerAction } from "@/components/business-search-action";
import { cn } from "@/lib/utils";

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
};

type SortKey = "rating" | "fastest" | "name";

export function HomeClient({
  businesses,
  categories,
  favoriteIds,
}: {
  businesses: Business[];
  categories: Category[];
  favoriteIds?: string[];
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
    if (needle.length < 2) { setProductMatchIds(null); return; }
    let cancelled = false;
    const t = setTimeout(async () => {
      const ids = await searchByProductServerAction(needle);
      if (!cancelled) setProductMatchIds(new Set(ids));
    }, 250);
    return () => { cancelled = true; clearTimeout(t); };
  }, [dq]);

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

    if (onlyOpen) list = list.filter((b) => b.is_open_now);

    list = [...list].sort((a, b) => {
      if (sort === "rating") {
        const diff = Number(b.rating_avg ?? -1) - Number(a.rating_avg ?? -1);
        if (diff !== 0) return diff;
        return (b.rating_count ?? 0) - (a.rating_count ?? 0);
      }
      if (sort === "fastest") {
        return (a.avg_prep_time_minutes ?? 999) - (b.avg_prep_time_minutes ?? 999);
      }
      return a.name.localeCompare(b.name, "es");
    });

    return list;
  }, [businesses, activeCategory, dq, onlyOpen, sort, productMatchIds]);

  const showingAll = !q && !activeCategory && !onlyOpen;

  return (
    <>
      {/* Barra de búsqueda — visualmente parte del header naranja */}
      <div className="bg-primary px-4 pt-1 pb-4">
        <div className="relative">
          <Search className="absolute left-4 top-1/2 -translate-y-1/2 size-5 text-on-surface-variant pointer-events-none" />
          <input
            type="search"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Comercios, platos y productos"
            className="w-full bg-surface-container-lowest border-none focus:outline-none rounded-full pl-12 pr-4 py-3 text-body-md shadow-lg placeholder:text-on-surface-variant/50"
          />
        </div>
      </div>

      {/* Sorteo banner (solo si no hay búsqueda activa) */}
      {showingAll && <SorteoBanner />}

      {/* Categorías — chips horizontales */}
      <div className="overflow-x-auto no-scrollbar bg-surface-container-lowest border-b border-outline-variant/60">
        <div className="flex gap-2 px-4 py-3 min-w-max">
          <CategoryChip
            label="Todos"
            isActive={!activeCategory}
            onClick={() => setActiveCategory(null)}
            icon={<Store className="size-4" />}
          />
          {categories.map((cat) => {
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

      {/* Filtros + conteo */}
      <div className="px-4 py-3 flex items-center gap-2 flex-wrap bg-surface">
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

      {/* Lista de comercios */}
      <section className="px-4 md:px-12 py-4 pb-8">
        {filtered.length === 0 ? (
          <div className="py-16 text-center">
            <p className="text-body-md text-on-surface-variant">
              {q
                ? `No encontramos nada para "${q}".`
                : "No hay comercios con esos filtros."}
            </p>
          </div>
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
                businessId={favoriteIds !== undefined ? b.id : undefined}
                isFavorite={favSet.has(b.id)}
                listIndex={i}
              />
            ))}
          </div>
        )}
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
      onClick={onClick}
      className={cn(
        "flex items-center gap-1.5 px-3.5 py-2 rounded-full text-label-md font-semibold whitespace-nowrap transition-colors shrink-0",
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
      onClick={onClick}
      className={cn(
        "px-3.5 py-1.5 rounded-full text-label-md font-semibold transition-colors border",
        active
          ? "bg-primary text-on-primary border-primary"
          : "bg-surface-container-lowest text-on-surface-variant border-outline-variant hover:border-outline",
      )}
    >
      {children}
    </button>
  );
}
