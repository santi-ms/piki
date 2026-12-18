"use client";

import { useDeferredValue, useEffect, useState, useMemo } from "react";
import { Search } from "@/components/icons";
import { BusinessCard } from "@/components/business-card";
import { searchByProductServerAction } from "@/components/business-search-action";

type Business = {
  id: string;
  slug: string;
  name: string;
  description?: string | null;
  cover_url?: string | null;
  category?: { name: string | null } | null;
  rating_avg?: number | null;
  rating_count?: number | null;
  avg_prep_time_minutes?: number | null;
  min_order_amount?: number | null;
  is_open_now?: boolean | null;
};

type SortKey = "rating" | "fastest" | "name";

const SORT_LABELS: Record<SortKey, string> = {
  rating: "Mejor valorados",
  fastest: "Más rápidos",
  name: "A–Z",
};

export function BusinessSearch({
  businesses,
  favoriteIds,
}: {
  businesses: Business[];
  favoriteIds?: string[];
}) {
  const favSet = useMemo(() => new Set(favoriteIds ?? []), [favoriteIds]);
  const [q, setQ] = useState("");
  const [onlyOpen, setOnlyOpen] = useState(false);
  const [sort, setSort] = useState<SortKey>("rating");
  const dq = useDeferredValue(q);
  // IDs de comercios que matchearon por nombre de producto (búsqueda
  // server-side con debounce). Si el query es corto o no hay match,
  // queda null y la búsqueda corre solo client-side por nombre.
  const [productMatchIds, setProductMatchIds] = useState<Set<string> | null>(
    null,
  );
  // Con menos de 2 letras no se busca por producto y los resultados viejos se
  // descartan. Se ajusta durante el render (estado derivado de otro estado),
  // no en un efecto, para no pintar un frame con los matches anteriores.
  const queryCorta = dq.trim().length < 2;
  const [eraCorta, setEraCorta] = useState(queryCorta);
  if (queryCorta !== eraCorta) {
    setEraCorta(queryCorta);
    if (queryCorta) setProductMatchIds(null);
  }

  useEffect(() => {
    const needle = dq.trim();
    if (needle.length < 2) return;
    let cancelled = false;
    const t = setTimeout(async () => {
      const ids = await searchByProductServerAction(needle);
      if (!cancelled) setProductMatchIds(new Set(ids));
    }, 250);
    return () => {
      cancelled = true;
      clearTimeout(t);
    };
  }, [dq]);

  const filtered = useMemo(() => {
    const needle = dq.trim().toLowerCase();
    let list = businesses;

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
        const aR = Number(a.rating_avg ?? -1);
        const bR = Number(b.rating_avg ?? -1);
        if (bR !== aR) return bR - aR;
        return (b.rating_count ?? 0) - (a.rating_count ?? 0);
      }
      if (sort === "fastest") {
        const aP = a.avg_prep_time_minutes ?? 999;
        const bP = b.avg_prep_time_minutes ?? 999;
        return aP - bP;
      }
      return a.name.localeCompare(b.name, "es");
    });

    return list;
  }, [businesses, dq, onlyOpen, sort, productMatchIds]);

  return (
    <>
      <div className="px-4 md:px-12 pb-3 md:pt-2">
        <div className="relative">
          <Search className="absolute left-4 top-1/2 -translate-y-1/2 size-5 text-on-surface-variant pointer-events-none" />
          <input
            type="search"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="¿Qué vas a pedir? Buscá por comercio o producto"
            className="w-full bg-surface-container-lowest border-2 border-outline-variant focus:border-primary focus:outline-none rounded-2xl pl-12 pr-4 py-3.5 text-body-md placeholder:text-on-surface-variant/50 shadow-card transition-colors"
          />
        </div>
      </div>

      <div className="px-4 md:px-12 pb-4 flex flex-wrap items-center gap-2">
        <Chip active={onlyOpen} onClick={() => setOnlyOpen((v) => !v)}>
          Solo abiertos
        </Chip>
        <div className="ml-auto flex items-center gap-1.5">
          {(Object.keys(SORT_LABELS) as SortKey[]).map((k) => (
            <Chip key={k} active={sort === k} onClick={() => setSort(k)}>
              {SORT_LABELS[k]}
            </Chip>
          ))}
        </div>
      </div>

      <section className="px-4 md:px-12">
        {filtered.length === 0 ? (
          <p className="text-body-md text-on-surface-variant py-12 text-center">
            {dq
              ? `No encontramos comercios para "${dq}".`
              : "No hay comercios que coincidan con los filtros."}
          </p>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4 md:gap-6">
            {filtered.map((b) => (
              <BusinessCard
                key={b.id}
                slug={b.slug}
                name={b.name}
                coverUrl={b.cover_url}
                category={b.category?.name ?? undefined}
                ratingAvg={b.rating_avg}
                ratingCount={b.rating_count}
                prepTimeMin={b.avg_prep_time_minutes}
                minOrderAmount={b.min_order_amount}
                isOpen={Boolean(b.is_open_now)}
                businessId={favoriteIds ? b.id : undefined}
                isFavorite={favSet.has(b.id)}
              />
            ))}
          </div>
        )}
      </section>
    </>
  );
}

function Chip({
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
      className={`px-3.5 py-1.5 rounded-full text-label-md font-semibold transition-colors border ${
        active
          ? "bg-primary text-on-primary border-primary"
          : "bg-surface-container-lowest text-on-surface-variant border-outline-variant hover:border-outline hover:text-on-surface"
      }`}
    >
      {children}
    </button>
  );
}
