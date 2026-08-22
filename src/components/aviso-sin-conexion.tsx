"use client";

import { useEffect, useState } from "react";
import { WifiOff, Check } from "@/components/icons";

/**
 * Avisa cuando se cae la conexión, y cuando vuelve.
 *
 * La app no decía nada: sin señal, los toques simplemente no hacían nada —
 * el botón se quedaba con el spinner, o la pantalla no cambiaba— y la lectura
 * natural es "la app se colgó", no "me quedé sin datos". Pasa seguido: Piki se
 * usa caminando y en moto, con 4G irregular, y el momento más caro es el
 * checkout, donde alguien puede tocar "Confirmar" tres veces creyendo que no
 * registró.
 *
 * Es sólo un aviso: no bloquea nada ni reintenta nada. Decir qué está pasando
 * ya evita la mitad del problema.
 */
export function AvisoSinConexion() {
  // "desconocido" hasta que el cliente lo mire: en el servidor no hay
  // navigator, y arrancar asumiendo "sin conexión" pintaría la barra roja por
  // un frame en cada carga.
  const [estado, setEstado] = useState<"ok" | "sin-conexion" | "volvio">("ok");

  useEffect(() => {
    const alCaerse = () => setEstado("sin-conexion");
    const alVolver = () => setEstado("volvio");

    window.addEventListener("offline", alCaerse);
    window.addEventListener("online", alVolver);

    // Si la app arrancó ya sin conexión no hay ningún evento que lo cuente,
    // así que se consulta una vez. Va en un timeout y no en el cuerpo del
    // efecto para no encadenar un render de más en el arranque.
    const inicial = setTimeout(() => {
      if (!navigator.onLine) setEstado("sin-conexion");
    }, 0);

    return () => {
      clearTimeout(inicial);
      window.removeEventListener("offline", alCaerse);
      window.removeEventListener("online", alVolver);
    };
  }, []);

  // "Volvió la conexión" se muestra un ratito y se va solo: es una buena
  // noticia, no un estado que haya que seguir mirando.
  useEffect(() => {
    if (estado !== "volvio") return;
    const t = setTimeout(() => setEstado("ok"), 3000);
    return () => clearTimeout(t);
  }, [estado]);

  if (estado === "ok") return null;

  const sinConexion = estado === "sin-conexion";

  return (
    <div
      // Arriba y no abajo.
      //
      // Abajo estaba anclado a --piki-nav-h, la misma medida que usa el botón
      // flotante del carrito, así que con productos en el carrito los dos
      // caían en el mismo lugar y la píldora tapaba la barra en un 83%
      // (medido: 40 de sus 48px). Justo cuando la conexión se corta es cuando
      // más importa ver en cuánto va el pedido.
      //
      // Arriba no compite con nada: el botón de volver y el corazón de la
      // pantalla de comercio están pegados a los costados y la píldora va
      // centrada. Además es donde el propio iPhone pone los avisos de estado,
      // así que es el lugar donde el ojo ya los busca.
      className="fixed inset-x-0 top-0 z-50 px-4 pt-safe-3 pointer-events-none"
      role="status"
      aria-live="polite"
    >
      <div
        // Baja desde arriba, no sube desde abajo: ahora entra por el techo.
        className={`mx-auto w-fit flex items-center justify-center gap-2 rounded-full px-4 py-2.5 shadow-floating animate-drop-in ${
          sinConexion
            ? "bg-on-surface text-on-primary"
            : "bg-success-container text-on-success-container"
        }`}
      >
        {sinConexion ? (
          <WifiOff className="size-4 shrink-0" />
        ) : (
          <Check className="size-4 shrink-0" />
        )}
        <span className="text-body-sm font-semibold">
          {sinConexion ? "Sin conexión" : "Volvió la conexión"}
        </span>
      </div>
    </div>
  );
}
