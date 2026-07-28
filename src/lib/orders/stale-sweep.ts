import "server-only";
import { getAdminClient } from "@/lib/supabase/admin";
import { refundOrderIfPaid } from "@/lib/orders/refund";
import {
  notifyBusinessOrderExpired,
  notifyCustomerAutoCancelled,
} from "@/lib/push/notifications";
import { sendTelegramToAdmin } from "@/lib/telegram/notify";
import { formatARS } from "@/lib/utils";

/**
 * Barrido de pedidos que se quedaron trabados.
 *
 * Antes esto vivía entero adentro de Postgres (`cancel_stale_pending_orders`,
 * pg_cron cada minuto) y tenía dos agujeros que costaron plata y pedidos
 * reales:
 *
 *  1. Postgres no puede llamar a la API de Mercado Pago, así que la función
 *     SQL excluía a propósito los pedidos ya pagados (`payment_status <>
 *     'paid'`) para no cancelarlos perdiendo la plata del cliente. El
 *     seguimiento manual que justificaba esa exclusión nunca existió: un
 *     pedido pago que el comercio no aceptaba quedaba en `pending_business`
 *     para siempre, con la plata del cliente adentro.
 *  2. Postgres tampoco puede mandar push. Cuando la función SQL cancelaba un
 *     pedido, el cliente no se enteraba: veía el estado recién si volvía a
 *     abrir la app.
 *
 * Acá corre desde Node, donde sí tenemos MP y push, así que las
 * cancelaciones automáticas devuelven la plata y avisan. El scheduler sigue
 * siendo pg_cron, que ahora golpea `/api/cron/stale-orders` vía pg_net.
 */

// El comercio tiene 15 minutos para aceptar. Es el mismo número que le
// mostramos en el contador de /admin y en los Términos: si se cambia, se
// cambia en los tres lados.
const ACCEPT_DEADLINE_MIN = 15;
// Checkout abandonado: la preferencia de MP ya venció hace rato.
const PAYMENT_DEADLINE_MIN = 45;
// Aceptado pero sin moverse. No cancelamos nada — la comida puede estar
// hecha — pero avisamos a Piki para que alguien llame antes de que el
// cliente se entere solo.
const STUCK_ALERT_MIN = 45;

const STUCK_STATUSES = [
  "preparing",
  "ready_for_pickup",
  "awaiting_rider",
  "picked_up",
  "in_transit",
] as const;

// Estos textos los lee `humanizeReason` en la pantalla del cliente
// (_closed-notice.tsx) para traducirlos a algo legible. Si cambian las
// palabras "automáticamente" o "pago no completado", hay que actualizar
// también ese mapa.
const REASON_NOT_ACCEPTED =
  "Cancelado automáticamente: el comercio no respondió a tiempo.";
const REASON_SCHEDULED_MISSED =
  "Cancelado automáticamente: el comercio no respondió antes del horario programado.";
const REASON_UNPAID = "Cancelado automáticamente: pago no completado.";

const CANCEL_COLUMNS =
  "id, order_number, business_id, payment_method, payment_status, mercadopago_payment_id, total";

type SweptOrder = {
  id: string;
  order_number: number;
  business_id: string;
  payment_method: string;
  payment_status: string;
  mercadopago_payment_id: string | null;
  total: number | string;
};

export type SweepResult = {
  cancelledNotAccepted: number;
  cancelledUnpaid: number;
  refunded: number;
  refundFailed: number;
  stuckAlerted: number;
};

export async function sweepStaleOrders(): Promise<SweepResult> {
  const admin = getAdminClient();
  const now = new Date();
  const nowIso = now.toISOString();
  const minutesAgo = (m: number) =>
    new Date(now.getTime() - m * 60_000).toISOString();

  // Cada UPDATE ... RETURNING es la reclamación atómica del pedido: al pasar
  // a 'cancelled' deja de matchear el filtro, así que dos corridas
  // superpuestas no pueden reembolsar el mismo pago dos veces.
  const [expired, expiredScheduled, unpaid] = await Promise.all([
    claim(
      admin
        .from("orders")
        .update({
          status: "cancelled",
          cancelled_at: nowIso,
          rejection_reason: REASON_NOT_ACCEPTED,
        })
        .eq("status", "pending_business")
        .eq("is_scheduled", false)
        // pending_business_at y no created_at: en Mercado Pago el pedido nace
        // en pending_payment y llega al comercio recién con el webhook. Con
        // created_at, un cliente que tardaba 25 min en pagar hacía que el
        // comercio recibiera el pedido y su cancelación casi juntos.
        .lt("pending_business_at", minutesAgo(ACCEPT_DEADLINE_MIN))
        .select(CANCEL_COLUMNS),
      "pending_business vencidos",
    ),
    claim(
      admin
        .from("orders")
        .update({
          status: "cancelled",
          cancelled_at: nowIso,
          rejection_reason: REASON_SCHEDULED_MISSED,
        })
        .eq("status", "pending_business")
        .eq("is_scheduled", true)
        .lt("scheduled_for", nowIso)
        .select(CANCEL_COLUMNS),
      "programados sin confirmar",
    ),
    claim(
      admin
        .from("orders")
        .update({
          status: "cancelled",
          cancelled_at: nowIso,
          rejection_reason: REASON_UNPAID,
        })
        .eq("status", "pending_payment")
        .lt("created_at", minutesAgo(PAYMENT_DEADLINE_MIN))
        .select(CANCEL_COLUMNS),
      "checkouts abandonados",
    ),
  ]);

  const result: SweepResult = {
    cancelledNotAccepted: expired.length + expiredScheduled.length,
    cancelledUnpaid: unpaid.length,
    refunded: 0,
    refundFailed: 0,
    stuckAlerted: 0,
  };

  for (const order of [...expired, ...expiredScheduled]) {
    const outcome = await settleAndNotify(order, true);
    if (outcome === "refunded") result.refunded += 1;
    if (outcome === "refund_failed") result.refundFailed += 1;
  }

  // Un pedido en `pending_payment` normalmente no tiene plata adentro: el
  // cliente nunca volvió del checkout. Pero si el webhook de MP llegó tarde
  // y lo dejó pago, `refundOrderIfPaid` lo devuelve igual — vale más una
  // llamada de más que quedarnos con plata de un pedido que nadie va a
  // cocinar.
  for (const order of unpaid) {
    const outcome = await settleAndNotify(order, false);
    if (outcome === "refunded") result.refunded += 1;
    if (outcome === "refund_failed") result.refundFailed += 1;
  }

  result.stuckAlerted = await alertStuckOrders(admin, now);

  return result;
}

async function claim(
  query: PromiseLike<{ data: unknown; error: { message: string } | null }>,
  label: string,
): Promise<SweptOrder[]> {
  const { data, error } = await query;
  if (error) {
    console.error(`[sweepStaleOrders] ${label}:`, error.message);
    return [];
  }
  return (data ?? []) as SweptOrder[];
}

type SettleOutcome = "none" | "refunded" | "refund_failed";

async function settleAndNotify(
  order: SweptOrder,
  notifyBusiness: boolean,
): Promise<SettleOutcome> {
  const hadMoney =
    order.payment_method === "mercadopago" && order.payment_status === "paid";

  // El reembolso va primero: la notificación al cliente le tiene que poder
  // decir si la plata ya salió o si quedó en manos de un humano.
  if (hadMoney) await refundOrderIfPaid(order);

  let outcome: SettleOutcome = "none";
  if (hadMoney) {
    const admin = getAdminClient();
    const { data } = await admin
      .from("orders")
      .select("payment_status, refund_failed_at, refund_failure_reason")
      .eq("id", order.id)
      .maybeSingle();
    outcome = data?.payment_status === "refunded" ? "refunded" : "refund_failed";

    await sendTelegramToAdmin(
      outcome === "refunded"
        ? `♻️ <b>Pedido #${order.order_number} cancelado solo</b>\n` +
            `El comercio no lo aceptó a tiempo. Reembolsados ${formatARS(Number(order.total))} al cliente.`
        : `🚨 <b>Pedido #${order.order_number}: reembolso FALLIDO</b>\n` +
            `Se canceló por falta de respuesta del comercio pero no se pudo devolver ${formatARS(Number(order.total))}.\n` +
            `Motivo: ${data?.refund_failure_reason ?? "desconocido"}\n` +
            `Resolver a mano en /admin-piki/reembolsos.`,
    );
  }

  // El cliente de un checkout abandonado nunca confirmó nada: avisarle que
  // "se canceló" un pedido que para él no existe es ruido.
  if (notifyBusiness) {
    await notifyCustomerAutoCancelled(order.id);
    await notifyBusinessOrderExpired(order.id);
  }

  return outcome;
}

/**
 * Pedidos aceptados que dejaron de moverse. No se tocan: se avisa por
 * Telegram una sola vez por pedido (`stale_alerted_at`) para que Piki
 * intervenga. Los tres casos que ya pasaron en producción —#29 cuatro días
 * en pantalla, #37 sin cerrar, #47 sin repartidor— habrían disparado esto.
 */
async function alertStuckOrders(
  admin: ReturnType<typeof getAdminClient>,
  now: Date,
): Promise<number> {
  const cutoff = new Date(now.getTime() - STUCK_ALERT_MIN * 60_000);
  const { data, error } = await admin
    .from("orders")
    .select(
      "id, order_number, status, accepted_at, ready_at, picked_up_at, business:businesses(name)",
    )
    .in("status", STUCK_STATUSES)
    .is("stale_alerted_at", null)
    .lt("accepted_at", cutoff.toISOString())
    .limit(20);

  if (error) {
    console.error("[sweepStaleOrders] pedidos trabados:", error.message);
    return 0;
  }

  const stuck = (data ?? []).filter((o) => {
    // Contra el último movimiento real, no contra la aceptación: una cocina
    // lenta que igual va avanzando no es un pedido trabado.
    const lastMove = Math.max(
      ...[o.accepted_at, o.ready_at, o.picked_up_at]
        .filter((t): t is string => Boolean(t))
        .map((t) => new Date(t).getTime()),
    );
    return lastMove < cutoff.getTime();
  });

  for (const order of stuck) {
    const biz = Array.isArray(order.business) ? order.business[0] : order.business;
    await sendTelegramToAdmin(
      `⏳ <b>Pedido #${order.order_number} trabado</b>\n` +
        `${biz?.name ?? "Comercio"} — sigue en <code>${order.status}</code> hace más de ${STUCK_ALERT_MIN} min.`,
    );
    await admin
      .from("orders")
      .update({ stale_alerted_at: now.toISOString() })
      .eq("id", order.id);
  }

  return stuck.length;
}
