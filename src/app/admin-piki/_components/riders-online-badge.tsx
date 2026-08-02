"use client";

import { useCallback, useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";

// Cuántos repartidores hay disponibles ahora mismo, al lado del título de
// Pedidos. Es el dato que decide si un pedido que entra se va a poder despachar
// o hay que salir a conseguir a alguien: sin esto había que abrir la pantalla de
// repartidores para enterarse, y el panel de pedidos queda abierto todo el día.
//
// Se actualiza solo por realtime sobre `riders` en vez de refrescar la página:
// el server component de pedidos hace varias queries por render y este contador
// cambia cada vez que un repartidor abre o cierra su app.
//
// Ojo con el criterio de "en línea": la app del repartidor sostiene
// availability='online' y el cron mark_stale_riders_offline lo apaga si no da
// señales por 5 minutos. O sea que la columna ya viene depurada y no hace falta
// filtrar por last_seen_at acá — y filtrarlo daría un número más chico que el
// que usa el broadcast de pedidos, que es el que importa.
export function RidersOnlineBadge({
  initialOnline,
  initialOnDelivery,
  cityId,
}: {
  initialOnline: number;
  initialOnDelivery: number;
  cityId: string | null;
}) {
  const [online, setOnline] = useState(initialOnline);
  const [onDelivery, setOnDelivery] = useState(initialOnDelivery);

  const refetch = useCallback(async () => {
    const supabase = createClient();
    let q = supabase
      .from("riders")
      .select("availability")
      .eq("status", "active")
      .in("availability", ["online", "on_delivery"]);
    if (cityId) q = q.eq("city_id", cityId);
    const { data, error } = await q;
    if (error || !data) return;
    setOnline(data.filter((r) => r.availability === "online").length);
    setOnDelivery(data.filter((r) => r.availability === "on_delivery").length);
  }, [cityId]);

  useEffect(() => {
    const supabase = createClient();
    let cancelled = false;
    let debounce: ReturnType<typeof setTimeout> | null = null;
    let retry: ReturnType<typeof setTimeout> | null = null;
    let ch: ReturnType<typeof supabase.channel> | null = null;

    // Varios repartidores conectándose a la vez (típico al abrir el turno) no
    // tienen por qué disparar una query por cada uno.
    const request = () => {
      if (debounce) clearTimeout(debounce);
      debounce = setTimeout(() => {
        if (!cancelled) refetch();
      }, 400);
    };

    // Mismo problema que OrdersWatcher: el canal se puede caer en silencio con
    // la pestaña en segundo plano y quedar muerto hasta recargar a mano.
    const connect = () => {
      if (cancelled) return;
      ch = supabase
        .channel("admin-piki-riders-online")
        .on(
          "postgres_changes",
          { event: "*", schema: "public", table: "riders" },
          request,
        )
        .subscribe((status) => {
          if (cancelled) return;
          if (
            status === "CHANNEL_ERROR" ||
            status === "TIMED_OUT" ||
            status === "CLOSED"
          ) {
            if (ch) supabase.removeChannel(ch);
            retry = setTimeout(connect, 3000);
          }
        });
    };
    connect();

    // Al volver a la pestaña puede haber eventos perdidos: el número que se ve
    // es viejo y no hay nada que lo corrija hasta el próximo cambio real.
    const onVisible = () => {
      if (document.visibilityState === "visible") request();
    };
    document.addEventListener("visibilitychange", onVisible);

    return () => {
      cancelled = true;
      document.removeEventListener("visibilitychange", onVisible);
      if (debounce) clearTimeout(debounce);
      if (retry) clearTimeout(retry);
      if (ch) supabase.removeChannel(ch);
    };
  }, [refetch]);

  const total = online + onDelivery;
  const hayLibres = online > 0;

  return (
    <span
      title={
        total === 0
          ? "Ningún repartidor tiene la app abierta"
          : `${online} libre${online === 1 ? "" : "s"} · ${onDelivery} en viaje`
      }
      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-label-md font-semibold ${
        hayLibres
          ? "bg-success-container text-on-success-container"
          : total > 0
            ? "bg-tertiary-container/40 text-on-tertiary-container"
            : "bg-error-container text-on-error-container"
      }`}
    >
      <span
        aria-hidden
        className={`size-2 rounded-full ${
          hayLibres
            ? "bg-success animate-pulse"
            : total > 0
              ? "bg-tertiary"
              : "bg-error"
        }`}
      />
      {total === 0
        ? "Sin repartidores"
        : `${online} libre${online === 1 ? "" : "s"}${
            onDelivery > 0 ? ` · ${onDelivery} en viaje` : ""
          }`}
    </span>
  );
}
