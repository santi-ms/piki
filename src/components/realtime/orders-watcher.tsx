"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

// Generic realtime watcher for the orders table. Debouncea los refresh
// para no disparar 5 re-fetches en serie cuando varios pedidos cambian
// estado en 100ms (caso comun en /admin con varios pedidos activos).
export function OrdersWatcher({
  channel,
  filter,
}: {
  channel: string;
  filter?: string;
}) {
  const router = useRouter();
  useEffect(() => {
    const supabase = createClient();
    let timer: ReturnType<typeof setTimeout> | null = null;
    let retryTimer: ReturnType<typeof setTimeout> | null = null;
    let pollTimer: ReturnType<typeof setInterval> | null = null;
    let ch: ReturnType<typeof supabase.channel> | null = null;
    let cancelled = false;
    // Última vez que el canal dio señales de vida. Lo usa el poll de respaldo
    // para no re-renderizar cuando el realtime está funcionando bien.
    let lastSignal = Date.now();
    const requestRefresh = () => {
      if (timer) clearTimeout(timer);
      timer = setTimeout(() => {
        router.refresh();
      }, 300);
    };
    // El canal puede caerse (pestaña en segundo plano, blip de red, token
    // de sesión que se refresca a mitad de camino) sin que nada lo avise —
    // sin este manejo, quedaba muerto para siempre y no llegaban más
    // updates hasta recargar el navegador a mano.
    const connect = () => {
      if (cancelled) return;
      ch = supabase
        .channel(channel)
        .on(
          "postgres_changes",
          {
            event: "*",
            schema: "public",
            table: "orders",
            ...(filter ? { filter } : {}),
          },
          () => {
            lastSignal = Date.now();
            requestRefresh();
          },
        )
        .subscribe((status) => {
          if (cancelled) return;
          if (status === "SUBSCRIBED") lastSignal = Date.now();
          if (status === "CHANNEL_ERROR" || status === "TIMED_OUT" || status === "CLOSED") {
            if (ch) supabase.removeChannel(ch);
            retryTimer = setTimeout(connect, 3000);
          }
        });
    };
    connect();
    // Los navegadores pueden pausar timers/websockets de pestañas en
    // segundo plano; al volver a foco pedimos un refresh igual, por si se
    // perdió algún evento sin que el canal llegara a marcar error.
    const onVisible = () => {
      if (document.visibilityState === "visible") requestRefresh();
    };
    document.addEventListener("visibilitychange", onVisible);
    // Red de seguridad: si el canal se muere en silencio (sin emitir error) con
    // la pestaña siempre en primer plano —caso típico de un comercio con el
    // panel abierto todo el día— nada lo despertaría.
    //
    // Antes esto refrescaba cada 45s SIEMPRE, aunque el canal estuviera sano:
    // un render completo del servidor, con sus dos llamadas de auth y sus
    // queries, cada 45 segundos por cada pestaña abierta y todo el día. Ahora
    // solo entra si hace rato que el canal no da señales, que es el único caso
    // que esta red de seguridad tenía que cubrir.
    const SILENCE_MS = 120_000;
    pollTimer = setInterval(() => {
      if (document.visibilityState !== "visible") return;
      // Un canal SANO no emite nada cuando no pasa nada, así que `lastSignal`
      // sólo se movía con un pedido de verdad: en un local tranquilo se
      // cumplían los 2 minutos de silencio y se disparaba un render completo
      // del servidor —con sus dos llamadas de auth y sus queries— cada dos
      // minutos, por cada panel abierto, todo el día. Preguntarle al canal si
      // sigue vivo cuesta nada y distingue "no pasó nada" de "se murió".
      if (ch && ch.state === "joined") {
        lastSignal = Date.now();
        return;
      }
      if (Date.now() - lastSignal < SILENCE_MS) return;
      lastSignal = Date.now();
      requestRefresh();
    }, 30_000);
    return () => {
      cancelled = true;
      document.removeEventListener("visibilitychange", onVisible);
      if (timer) clearTimeout(timer);
      if (retryTimer) clearTimeout(retryTimer);
      if (pollTimer) clearInterval(pollTimer);
      if (ch) supabase.removeChannel(ch);
    };
  }, [channel, filter, router]);
  return null;
}
