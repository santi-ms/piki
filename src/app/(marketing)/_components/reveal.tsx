"use client";

import { useEffect, useRef, useState } from "react";

/**
 * Aparición al entrar en pantalla, como MEJORA y no como requisito.
 *
 * Antes el estado inicial era `opacity-0 translate-y-6` y sólo se volvía
 * visible cuando un IntersectionObserver disparaba. Con 67 de estos wrappers en
 * las tres páginas de marketing, eso significaba que si el JS fallaba, tardaba
 * en hidratar en 3G, o el observador no llegaba a correr, el visitante veía el
 * encabezado y abajo una página en blanco. Para un sitio cuyo tráfico entra por
 * un link de WhatsApp con la señal de un pueblo, eso es la diferencia entre una
 * landing y una pantalla vacía.
 *
 * Ahora arranca visible. El JS sólo esconde lo que está POR DEBAJO del
 * viewport, que es contenido que el usuario todavía no puede ver, así que el
 * cambio de visible a oculto no se percibe. Lo que ya está a la vista no se
 * toca: aparece de una, que además es mejor para el tiempo de carga percibido.
 */
export function Reveal({
  children,
  delay = 0,
  className = "",
}: {
  children: React.ReactNode;
  delay?: number;
  className?: string;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [hidden, setHidden] = useState(false);

  useEffect(() => {
    const node = ref.current;
    if (!node) return;

    // Con movimiento reducido no escondemos nada: no hay animación que valga
    // la pena y esconder contenido sería puro riesgo.
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;

    // Si ya está en pantalla, dejarlo. Esconderlo para animarlo produciría un
    // parpadeo justo en lo primero que se ve.
    if (node.getBoundingClientRect().top < window.innerHeight) return;

    setHidden(true);
    const obs = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setHidden(false);
          obs.disconnect();
        }
      },
      { threshold: 0.12, rootMargin: "0px 0px -60px 0px" },
    );
    obs.observe(node);
    return () => obs.disconnect();
  }, []);

  return (
    <div
      ref={ref}
      style={{ transitionDelay: `${delay}ms` }}
      className={`transition-[opacity,transform] duration-500 ease-out ${
        hidden ? "opacity-0 translate-y-6" : "opacity-100 translate-y-0"
      } ${className}`}
    >
      {children}
    </div>
  );
}
