"use client";

import { useState } from "react";
import { Wallet } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { formatARS } from "@/lib/utils";

/**
 * Retomar el pago de un pedido que quedó en pending_payment.
 *
 * Hasta acá era un callejón sin salida caro: el pedido existe, el comercio lo
 * ve venir, y el seguimiento decía "Confirmá tu pago" sin ningún botón para
 * confirmarlo. Se llega ahí por lo más común del mundo — se cierra la pestaña
 * de Mercado Pago, se corta el 4G, la tarjeta rebota — y lo único que ofrecía
 * la app era "podés intentarlo de nuevo desde el carrito", que para entonces
 * puede estar vacío. A los 45 minutos de creado, pg_cron lo cancela solo (ver
 * migración 35 y las que la reescriben).
 *
 * El backend ya estaba listo: /api/mp/preference toma un orderId, comprueba
 * que sea del usuario y que siga en pending_payment, y devuelve un link nuevo
 * de Mercado Pago. Está pensado para reintentos (excluye su propia reserva al
 * calcular el recupero de deuda del comercio). Sólo faltaba el botón.
 */
export function PagarAhora({
  orderId,
  total,
}: {
  orderId: string;
  total: number;
}) {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const pagar = async () => {
    setPending(true);
    setError(null);
    try {
      const res = await fetch("/api/mp/preference", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ orderId }),
      });
      const data = await res.json();
      if (!res.ok || !data.checkoutUrl) {
        setError(data.error ?? "No pudimos abrir el pago. Probá de nuevo.");
        setPending(false);
        return;
      }
      // Sin volver a habilitar el botón: se está yendo a Mercado Pago y dejarlo
      // activo un instante más invita a un segundo toque que abriría dos pagos.
      window.location.href = data.checkoutUrl;
    } catch {
      setError("Error de conexión. Revisá tu red e intentá de nuevo.");
      setPending(false);
    }
  };

  return (
    // Va DEBAJO del TrackingHero, que ya dice "Confirmá tu pago" y que apenas
    // se acredite el comercio empieza a preparar. Acá sólo se agrega lo que el
    // hero no dice —que el pedido tiene fecha de vencimiento— y el botón.
    <div className="bg-surface-container-lowest rounded-2xl shadow-card p-5 mb-4 animate-slide-up">
      <p className="text-body-sm text-on-surface-variant mb-4">
        Si no lo pagás, el pedido se cancela solo a los 45 minutos de haberlo
        hecho.
      </p>
      {error ? (
        <p className="text-body-sm text-on-error-container bg-error-container rounded-lg px-3 py-2 mb-3">
          {error}
        </p>
      ) : null}
      <Button size="lg" block loading={pending} onClick={pagar}>
        <Wallet className="size-5 shrink-0" />
        Pagar {formatARS(total)}
      </Button>
    </div>
  );
}
