"use client";

import { useEffect, useRef } from "react";
import Image from "next/image";
import Link from "next/link";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { consultaConMovimiento } from "../../_noche/movimiento";

export type Cartel = {
  slug: string;
  img: string;
  nombre: string;
  rubro: string;
};

/**
 * Los carteles reales de los comercios, en una pista que se desliza de costado
 * mientras se baja.
 *
 * Son las portadas que cada comercio subió a Piki: casi todas son su logo o su
 * cartel, no fotos. Juntas funcionan como una cuadra de locales, que es lo que
 * esta sección quiere decir. Las imágenes viven en /public/prototipo, copiadas
 * y comprimidas, para que la landing no sume tráfico al plan de Supabase.
 *
 * En celular o con movimiento reducido, la pista se recorre con el dedo.
 */
export function ParedDeCarteles({
  carteles,
  children,
}: {
  carteles: Cartel[];
  children: React.ReactNode;
}) {
  const seccion = useRef<HTMLElement>(null);
  const pista = useRef<HTMLDivElement>(null);

  useEffect(() => {
    gsap.registerPlugin(ScrollTrigger);
    const s = seccion.current;
    const p = pista.current;
    if (!s || !p) return;

    const mm = gsap.matchMedia();
    mm.add(
      consultaConMovimiento("(min-width: 1024px)"),
      () => {
        s.classList.add("is-pinned");
        const recorrido = () => Math.max(0, p.scrollWidth - s.clientWidth);
        gsap.to(p, {
          x: () => -recorrido(),
          ease: "none",
          scrollTrigger: {
            trigger: s,
            start: "top top",
            end: () => "+=" + recorrido(),
            pin: true,
            scrub: 0.6,
            invalidateOnRefresh: true,
          },
        });
        return () => s.classList.remove("is-pinned");
      },
    );
    return () => mm.revert();
  }, []);

  return (
    <section ref={seccion} className="pc" aria-label="Comercios de Oberá en Piki">
      <div className="pc-cab">{children}</div>
      <div ref={pista} className="pc-pista">
        {carteles.map((c) => (
          <Link key={c.slug} href={`/comercio/${c.slug}`} className="pc-cartel">
            <span className="pc-foto">
              <Image
                src={`/prototipo/comercios/${c.img}.webp`}
                alt={`Cartel de ${c.nombre}`}
                fill
                sizes="(min-width: 1024px) 30vw, 80vw"
              />
            </span>
            <span className="pc-nombre">{c.nombre}</span>
            <span className="pc-rubro">{c.rubro}</span>
          </Link>
        ))}
      </div>
    </section>
  );
}
