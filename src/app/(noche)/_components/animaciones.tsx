"use client";

import { useEffect } from "react";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { MotionPathPlugin } from "gsap/MotionPathPlugin";
import { consultaConMovimiento } from "../../_noche/movimiento";

/**
 * Lo que se mueve con el scroll en las páginas para sumarse. Todo parte de la
 * página ya completa y quieta (así se ve sin JavaScript o con "reducir
 * movimiento"): acá sólo se le agrega el movimiento encima.
 *
 * - Los pasos: la línea que los une se llena a medida que se baja y cada
 *   número se prende cuando la línea llega a él.
 * - Los recibos: las filas se imprimen de a una la primera vez que aparecen.
 * - El mapa de repartidores: una moto recorre una de las rutas, en vuelta.
 */
export function Animaciones() {
  useEffect(() => {
    gsap.registerPlugin(ScrollTrigger, MotionPathPlugin);
    const mm = gsap.matchMedia();

    mm.add(consultaConMovimiento(), () => {
      document.querySelectorAll<HTMLElement>(".s-pasos-lista").forEach((lista) => {
        const pasos = [...lista.querySelectorAll<HTMLElement>(".s-paso")];
        lista.classList.add("is-animado");
        pasos.forEach((paso, i) => {
          ScrollTrigger.create({
            trigger: paso,
            start: "top 62%",
            onEnter: () => paso.classList.add("is-activo"),
            onLeaveBack: () => paso.classList.remove("is-activo"),
          });
          // El tramo va de este número al siguiente: se llena en el mismo
          // recorrido de scroll que lleva de prender uno a prender el otro.
          const relleno = paso.querySelector(".s-paso-relleno");
          const siguiente = pasos[i + 1];
          if (relleno && siguiente) {
            gsap.fromTo(
              relleno,
              { scaleY: 0 },
              {
                scaleY: 1,
                ease: "none",
                scrollTrigger: {
                  trigger: paso,
                  start: "top 62%",
                  endTrigger: siguiente,
                  end: "top 62%",
                  scrub: 0.4,
                },
              },
            );
          }
        });
      });

      document.querySelectorAll<HTMLElement>(".s-recibo").forEach((recibo) => {
        gsap.from(recibo.querySelectorAll(".s-recibo-fila"), {
          autoAlpha: 0,
          y: 14,
          duration: 0.6,
          stagger: 0.14,
          ease: "power3.out",
          scrollTrigger: { trigger: recibo, start: "top 82%", once: true },
        });
      });

      const moto = document.querySelector<SVGElement>(".sr-moto");
      const ruta = document.querySelector<SVGPathElement>(".sr-ruta-moto");
      if (moto && ruta) {
        gsap.set(moto, { autoAlpha: 1 });
        gsap.to(moto, {
          motionPath: { path: ruta, align: ruta, alignOrigin: [0.5, 0.5] },
          duration: 9,
          ease: "none",
          repeat: -1,
          repeatDelay: 1.2,
          // Arranca cuando las rutas terminaron de dibujarse (ver .sr-ruta).
          delay: 2.4,
        });
      }

      return () => {
        document
          .querySelectorAll(".s-pasos-lista")
          .forEach((l) => l.classList.remove("is-animado"));
      };
    });

    return () => mm.revert();
  }, []);

  return null;
}
