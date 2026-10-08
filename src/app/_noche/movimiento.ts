/**
 * Cuándo se arman las animaciones del diseño nuevo.
 *
 * Se respeta "reducir movimiento" del sistema: con eso activado la página se ve
 * entera y quieta. En desarrollo, `?movimiento` en la URL fuerza las
 * animaciones igual: el navegador de pruebas tiene esa preferencia prendida y
 * sin esto no hay forma de ver la versión animada antes de subirla. En
 * producción el interruptor no existe (NODE_ENV se reemplaza al compilar).
 */
function forzado(): boolean {
  return (
    process.env.NODE_ENV !== "production" &&
    typeof window !== "undefined" &&
    new URLSearchParams(window.location.search).has("movimiento")
  );
}

/** Consulta para gsap.matchMedia: la condición de pantalla más la de movimiento. */
export function consultaConMovimiento(pantalla?: string): string {
  const partes = [pantalla, forzado() ? null : "(prefers-reduced-motion: no-preference)"];
  return partes.filter(Boolean).join(" and ") || "all";
}

/** Para lo que no pasa por matchMedia (el scroll suave). */
export function quiereMovimiento(): boolean {
  return forzado() || !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}
