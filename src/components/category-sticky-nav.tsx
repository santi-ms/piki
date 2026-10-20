"use client";

import { useEffect, useRef, useState } from "react";

type Cat = { id: string; name: string };

/**
 * Barra de categorías sticky con scroll-spy para la página del comercio.
 * Aparece sólo cuando hay 2 o más categorías con ítems.
 * Hace smooth-scroll a cada sección al hacer tap.
 */
export function CategoryStickyNav({ categories }: { categories: Cat[] }) {
  const [activeId, setActiveId] = useState<string>(categories[0]?.id ?? "");
  const scrollRef = useRef<HTMLDivElement>(null);

  // Scroll-spy: marca la categoría activa usando IntersectionObserver.
  useEffect(() => {
    if (categories.length < 2) return;

    const observers = categories.map((c) => {
      const el = document.getElementById(`cat-${c.id}`);
      if (!el) return null;
      const obs = new IntersectionObserver(
        ([entry]) => {
          if (entry.isIntersecting) setActiveId(c.id);
        },
        // Cuando el encabezado de sección está en el tercio superior de la pantalla
        { rootMargin: "-30% 0px -65% 0px", threshold: 0 },
      );
      obs.observe(el);
      return obs;
    });

    return () => observers.forEach((o) => o?.disconnect());
  }, [categories]);

  // Centra la pill activa cuando cambia por scroll (sin scrollIntoView que en Chrome
  // causa que la página vuelva al inicio cuando el nav es sticky).
  useEffect(() => {
    const nav = scrollRef.current;
    if (!nav) return;
    const active = nav.querySelector<HTMLElement>("[data-active=true]");
    if (!active) return;
    const navWidth = nav.offsetWidth;
    const elLeft = active.offsetLeft;
    const elWidth = active.offsetWidth;
    const target = elLeft - navWidth / 2 + elWidth / 2;
    nav.scrollTo({ left: target, behavior: "smooth" });
  }, [activeId]);

  if (categories.length < 2) return null;

  return (
    <div className="sticky top-safe z-20 bg-background/95 backdrop-blur-sm border-b border-outline-variant/30 -mx-4 md:-mx-8">
      <div
        ref={scrollRef}
        className="flex gap-2 overflow-x-auto no-scrollbar px-4 md:px-8 py-2.5"
      >
        {categories.map((c) => {
          const active = activeId === c.id;
          return (
            <a
              key={c.id}
              href={`#cat-${c.id}`}
              data-active={active}
              onClick={() => {
                // Las categorías son <details> colapsables — el navegador no
                // siempre las abre solo al navegar al ancla, así que lo
                // forzamos para que el tap siempre muestre los productos.
                const el = document.getElementById(`cat-${c.id}`);
                if (el instanceof HTMLDetailsElement) el.open = true;
              }}
              aria-current={active ? "location" : undefined}
              className={`min-h-11 inline-flex items-center shrink-0 px-4 py-1.5 rounded-full text-label-md font-semibold transition-colors duration-150 ${
                active
                  ? "bg-primary text-on-primary"
                  : "bg-surface-container text-on-surface-variant hover:bg-surface-container-high"
              }`}
            >
              {c.name}
            </a>
          );
        })}
      </div>
    </div>
  );
}
