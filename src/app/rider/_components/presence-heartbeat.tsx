"use client";

import { useEffect } from "react";
import { touchRiderPresenceAction } from "../actions";

// Manda un heartbeat cada 45s mientras el rider tiene alguna pantalla de
// /rider abierta (montado en el layout, no en una página puntual, para
// que siga corriendo también en /rider/[id] mientras hace una entrega).
// Si el rider está offline el heartbeat no tiene efecto en el estado
// visible — solo importa mientras cron.mark_stale_riders_offline evalúa
// riders con availability='online'.
const HEARTBEAT_INTERVAL_MS = 45_000;

export function RiderPresenceHeartbeat() {
  useEffect(() => {
    void touchRiderPresenceAction();
    const id = setInterval(() => {
      void touchRiderPresenceAction();
    }, HEARTBEAT_INTERVAL_MS);

    // Al volver de background (celular bloqueado, cambió de app y volvió)
    // mandamos uno de inmediato en vez de esperar al próximo tick.
    const onVisible = () => {
      if (document.visibilityState === "visible") void touchRiderPresenceAction();
    };
    document.addEventListener("visibilitychange", onVisible);

    return () => {
      clearInterval(id);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, []);
  return null;
}
