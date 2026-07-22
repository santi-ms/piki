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
          requestRefresh,
        )
        .subscribe((status) => {
          if (cancelled) return;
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
    // panel abierto todo el día— nada lo despertaría. Un refresh periódico
    // garantiza que un pedido nuevo aparezca en <45s aunque el realtime falle.
    // Solo con la pestaña visible, para no re-fetchear en segundo plano.
    pollTimer = setInterval(() => {
      if (document.visibilityState === "visible") requestRefresh();
    }, 45000);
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
