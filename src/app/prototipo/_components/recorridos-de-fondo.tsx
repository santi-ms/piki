"use client";

import { useEffect, useRef } from "react";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { MAPA } from "../_data/mapa";
import { consultaConMovimiento } from "./movimiento";

/**
 * Cuatro recorridos reales de reparto que se dibujan a medida que entra la
 * sección de repartidores. Salen de comercios de verdad (La Reina, San Telmo,
 * Local café y MaxiSushi) hacia esquinas cualquiera de la ciudad: ninguno es
 * la dirección de un cliente.
 *
 * Acá el mapa va adentro del mismo SVG (como <image>) porque no hay cámara que
 * mover: sólo se dibujan líneas, y así calles y recorridos quedan alineados sin
 * cálculos.
 */

const RUTAS = [MAPA.recorrido, ...MAPA.recorridosDeFondo];

const VIEWBOX = (() => {
  const n = RUTAS.flatMap((d) => (d.match(/-?\d+(?:\.\d+)?/g) ?? []).map(Number));
  const xs = n.filter((_, i) => i % 2 === 0);
  const ys = n.filter((_, i) => i % 2 === 1);
  const margen = 90;
  const x = Math.min(...xs) - margen;
  const y = Math.min(...ys) - margen;
  const w = Math.max(...xs) - Math.min(...xs) + margen * 2;
  const h = Math.max(...ys) - Math.min(...ys) + margen * 2;
  return `${x.toFixed(0)} ${y.toFixed(0)} ${w.toFixed(0)} ${h.toFixed(0)}`;
})();

export function RecorridosDeFondo() {
  const ref = useRef<SVGSVGElement>(null);

  useEffect(() => {
    gsap.registerPlugin(ScrollTrigger);
    const svg = ref.current;
    if (!svg) return;

    const mm = gsap.matchMedia();
    mm.add(consultaConMovimiento(), () => {
      svg.querySelectorAll<SVGPathElement>(".rf-ruta").forEach((p, i) => {
        const largo = p.getTotalLength();
        gsap.fromTo(
          p,
          { strokeDasharray: largo, strokeDashoffset: largo },
          {
            strokeDashoffset: 0,
            ease: "none",
            scrollTrigger: {
              trigger: svg,
              start: `top ${88 - i * 6}%`,
              end: `bottom ${70 - i * 6}%`,
              scrub: 0.6,
            },
          },
        );
      });
    });
    return () => mm.revert();
  }, []);

  return (
    <svg
      ref={ref}
      className="rf"
      viewBox={VIEWBOX}
      preserveAspectRatio="xMidYMid slice"
      role="img"
      aria-label="Cuatro recorridos de reparto sobre el mapa de Oberá"
    >
      <image
        href="/prototipo/obera-calles.svg"
        x="0"
        y="0"
        width={MAPA.ancho}
        height={MAPA.alto}
      />
      {RUTAS.map((d, i) => (
        <path key={i} className="rf-ruta" d={d} />
      ))}
    </svg>
  );
}
