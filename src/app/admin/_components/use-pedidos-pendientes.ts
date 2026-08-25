"use client";

import { useEffect, useRef, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { prepararAlerta, sonarAlerta } from "@/lib/alerta-sonora";

/**
 * Cuántos pedidos están esperando que el comercio los acepte, en vivo.
 *
 * Vive en la navegación —que está en TODAS las pantallas del panel— y no en el
 * tablero, porque el problema era justamente ese: OrdersWatcher estaba montado
 * sólo en tablero, lista y detalle. En Menú, Ingresos, Configuración,
 * Promociones y Ayuda no pasaba nada: ni aviso, ni refresco, ni marca en la
 * pestaña. Y el Menú es donde más rato pasa el comercio (12 de 25 no pueden
 * vender por falta de productos), que es el mismo rato en que puede entrar un
 * pedido y autocancelarse a los 15 minutos.
 *
 * Suena y vibra cuando el número SUBE. Va acá y no en el push a propósito: esto
 * funciona aunque la persona nunca haya dado permiso de notificaciones, que es
 * un caso bastante común.
 *
 * Ante cualquier error devuelve 0 y no molesta: es una señal de más, no la
 * única. El aviso por push y la pantalla de pedidos siguen estando.
 */
export function usePedidosPendientes(businessId: string | undefined): number {
  const [cuantos, setCuantos] = useState(0);
  // El valor anterior, para detectar el flanco de subida. Arranca en null para
  // no sonar en la primera lectura: entrar al panel con dos pedidos esperando
  // no es un pedido nuevo.
  const previo = useRef<number | null>(null);

  useEffect(() => {
    if (!businessId) {
      previo.current = null;
      return;
    }

    prepararAlerta();

    const supabase = createClient();
    let cancelado = false;
    let debounce: ReturnType<typeof setTimeout> | null = null;
    let reintento: ReturnType<typeof setTimeout> | null = null;
    let ch: ReturnType<typeof supabase.channel> | null = null;

    const contar = async () => {
      try {
        const { count, error } = await supabase
          .from("orders")
          .select("id", { count: "exact", head: true })
          .eq("business_id", businessId)
          .eq("status", "pending_business");
        if (error || cancelado || count === null) return;
        setCuantos(count);
        if (previo.current !== null && count > previo.current) sonarAlerta();
        previo.current = count;
      } catch {
        // Sin conexión no se toca el número: mejor mostrar el último conocido
        // que parpadear a cero y hacerle creer que no tiene nada esperando.
      }
    };

    const pedirConteo = () => {
      if (debounce) clearTimeout(debounce);
      // Varios cambios de estado seguidos son un solo conteo.
      debounce = setTimeout(contar, 400);
    };

    // Mismo manejo de caída que OrdersWatcher: el canal se muere sin avisar
    // (pestaña en segundo plano, blip de red, token que se refresca) y sin
    // reconexión queda mudo para siempre.
    const conectar = () => {
      if (cancelado) return;
      ch = supabase
        .channel(`admin-pendientes-${businessId}`)
        .on(
          "postgres_changes",
          {
            event: "*",
            schema: "public",
            table: "orders",
            filter: `business_id=eq.${businessId}`,
          },
          pedirConteo,
        )
        .subscribe((status) => {
          if (cancelado) return;
          if (status === "SUBSCRIBED") void contar();
          if (
            status === "CHANNEL_ERROR" ||
            status === "TIMED_OUT" ||
            status === "CLOSED"
          ) {
            if (ch) supabase.removeChannel(ch);
            reintento = setTimeout(conectar, 3000);
          }
        });
    };

    void contar();
    conectar();

    const alVolver = () => {
      if (document.visibilityState === "visible") pedirConteo();
    };
    document.addEventListener("visibilitychange", alVolver);

    return () => {
      cancelado = true;
      document.removeEventListener("visibilitychange", alVolver);
      if (debounce) clearTimeout(debounce);
      if (reintento) clearTimeout(reintento);
      if (ch) supabase.removeChannel(ch);
    };
  }, [businessId]);

  // Derivado y no un setState en el efecto: sin comercio no hay nada que
  // contar, y poner el estado en cero desde adentro del efecto dispara un
  // render en cascada.
  return businessId ? cuantos : 0;
}
