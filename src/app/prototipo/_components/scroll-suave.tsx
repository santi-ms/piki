"use client";

import { useEffect } from "react";
import Lenis from "lenis";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { quiereMovimiento } from "./movimiento";

/**
 * Scroll suave de la página entera (Lenis), sincronizado con ScrollTrigger.
 *
 * Los dos tienen que correr en el MISMO reloj: si Lenis avanza por su cuenta y
 * ScrollTrigger lee la posición en otro momento, las animaciones atadas al
 * scroll van un cuadro atrasadas y tiemblan. Por eso Lenis se mueve desde el
 * ticker de GSAP y le avisa a ScrollTrigger en cada paso.
 *
 * Con "reducir movimiento" activado no se instala: queda el scroll nativo.
 */
export function ScrollSuave() {
  useEffect(() => {
    if (!quiereMovimiento()) return;
    gsap.registerPlugin(ScrollTrigger);

    const lenis = new Lenis({ lerp: 0.1 });
    lenis.on("scroll", ScrollTrigger.update);
    const avanzar = (segundos: number) => lenis.raf(segundos * 1000);
    gsap.ticker.add(avanzar);
    gsap.ticker.lagSmoothing(0);

    return () => {
      gsap.ticker.remove(avanzar);
      lenis.destroy();
    };
  }, []);

  return null;
}
