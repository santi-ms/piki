"use client";

import { useDeferredValue, useState, useMemo } from "react";
import { Search } from "@/components/icons";
import { BusinessCard } from "@/components/business-card";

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

export function BusinessSearch({ businesses }: { businesses: Business[] }) {
  const [q, setQ] = useState("");
  const dq = useDeferredValue(q);

  const filtered = useMemo(() => {
    const needle = dq.trim().toLowerCase();
    if (!needle) return businesses;
    return businesses.filter(
      (b) =>
        b.name.toLowerCase().includes(needle) ||
        b.description?.toLowerCase().includes(needle) ||
        b.category?.name?.toLowerCase().includes(needle),
    );
  }, [businesses, dq]);

  return (
    <>
      <div className="px-4 md:px-12 pb-6 md:pt-2">
        <div className="relative max-w-xl">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 size-5 text-on-surface-variant" />
          <input
            type="search"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="¿Qué vas a pedir hoy?"
            className="w-full bg-surface-container-lowest border border-outline-variant/60 focus:border-primary focus:outline-none rounded-xl pl-10 pr-4 py-3 text-body-md placeholder:text-on-surface-variant/60 shadow-card"
          />
        </div>
      </div>

      <section className="px-4 md:px-12">
        {filtered.length === 0 ? (
          <p className="text-body-md text-on-surface-variant py-12 text-center">
            No encontramos comercios para “{dq}”.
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
              />
            ))}
          </div>
        )}
      </section>
    </>
  );
}
