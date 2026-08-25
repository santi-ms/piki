"use client";

import { useEffect, useState } from "react";

/**
 * Cuánto le queda a un pedido antes de que se cancele solo.
 *
 * Existía sólo dentro de PendingOrderBanner, o sea en el DETALLE del pedido.
 * En la lista —que es donde el comercio mira primero cuando entran varios— no
 * había reloj: se veía "hace 12 min" y nada indicaba que a los 15 el pedido se
 * cancela y el cliente pierde la compra.
 *
 * El mismo criterio que el banner: corre para todo pedido no programado, pagado
 * o no. Los programados quedan esperando hasta su hora y no se cancelan a los
 * 15 minutos, así que ahí mostrar un reloj asusta sin motivo.
 */
export function CuentaRegresiva({
  createdAt,
  minutos,
  isScheduled = false,
  className = "",
}: {
  createdAt: string;
  minutos: number;
  isScheduled?: boolean;
  className?: string;
}) {
  // Arranca en 0 para que el render del servidor y la primera hidratación
  // coincidan: Date.now() en el servidor daría otro número y React se quejaría.
  const [now, setNow] = useState(0);

  useEffect(() => {
    if (isScheduled) return;
    // El primer valor va en un microtask y no derecho en el cuerpo del efecto:
    // un setState sincrónico ahí dispara un render en cascada. La diferencia en
    // pantalla es nula —el microtask corre antes del siguiente frame— y el
    // reloj arranca igual de rápido.
    queueMicrotask(() => setNow(Date.now()));
    const i = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(i);
  }, [isScheduled]);

  if (isScheduled) return null;

  const deadline = new Date(createdAt).getTime() + minutos * 60_000;
  const restante = now === 0 ? minutos * 60_000 : deadline - now;

  if (restante <= 0) {
    return (
      <span className={`tabular-nums font-bold text-error ${className}`}>
        Se cancela
      </span>
    );
  }

  const total = Math.floor(restante / 1000);
  const m = Math.floor(total / 60);
  const s = total % 60;
  // Menos de dos minutos: es el momento de mirar la pantalla.
  const urgente = restante < 120_000;

  return (
    <span
      className={`tabular-nums font-bold ${urgente ? "text-error" : "text-on-surface-variant"} ${className}`}
      aria-label={`Quedan ${m} minutos y ${s} segundos para aceptar`}
    >
      {m}:{s.toString().padStart(2, "0")}
    </span>
  );
}
