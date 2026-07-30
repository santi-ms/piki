"use client";

import { useEffect, useRef } from "react";

/**
 * El comportamiento que todo modal necesita y que ninguno de los doce de la app
 * tenía: cerrar con Escape, bloquear el scroll de atrás, atrapar el foco
 * adentro y devolverlo al elemento que lo abrió.
 *
 * Sin esto, con teclado se podía tabular desde el modal hacia la página de
 * abajo y quedarse sin forma de volver ni de cerrar; y en mobile el fondo
 * scrolleaba detrás del modal, que es de las cosas que más rápido delatan que
 * algo está mal armado.
 *
 * Uso: el ref va en el panel interno (el que NO es el fondo oscuro), y ese
 * panel necesita `tabIndex={-1}` para poder recibir el foco inicial.
 *
 *   const panelRef = useModal(onClose);
 *   <div className="fixed inset-0 …" onClick={onClose}>
 *     <div ref={panelRef} tabIndex={-1} onClick={(e) => e.stopPropagation()}>
 */
export function useModal(onClose: () => void) {
  const panelRef = useRef<HTMLDivElement>(null);
  // onClose suele venir como arrow inline, o sea distinta en cada render. Si
  // fuera dependencia del efecto, el modal volvería a bloquear el scroll y a
  // mover el foco en cada tecleo.
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    const abrioEl = document.activeElement as HTMLElement | null;

    // Bloqueo del scroll de atrás. Compensamos el ancho de la barra que
    // desaparece para que la página no pegue un salto lateral al abrir.
    const { overflow, paddingRight } = document.body.style;
    const barra = window.innerWidth - document.documentElement.clientWidth;
    document.body.style.overflow = "hidden";
    if (barra > 0) document.body.style.paddingRight = `${barra}px`;

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.stopPropagation();
        onCloseRef.current();
        return;
      }
      if (e.key !== "Tab") return;
      const panel = panelRef.current;
      if (!panel) return;
      const focusables = panel.querySelectorAll<HTMLElement>(
        'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
      );
      if (focusables.length === 0) return;
      const primero = focusables[0];
      const ultimo = focusables[focusables.length - 1];
      if (e.shiftKey && document.activeElement === primero) {
        e.preventDefault();
        ultimo.focus();
      } else if (!e.shiftKey && document.activeElement === ultimo) {
        e.preventDefault();
        primero.focus();
      }
    };
    document.addEventListener("keydown", onKeyDown);
    panelRef.current?.focus();

    return () => {
      document.removeEventListener("keydown", onKeyDown);
      document.body.style.overflow = overflow;
      document.body.style.paddingRight = paddingRight;
      // Devolver el foco a donde estaba: si no, el lector de pantalla queda
      // parado al principio del documento después de cerrar.
      abrioEl?.focus?.();
    };
  }, []);

  return panelRef;
}
