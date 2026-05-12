import "server-only";
import { getAdminClient } from "@/lib/supabase/admin";
import { sendPushToUser, sendPushToUsers } from "./server";

type OrderEvent =
  | "accepted"
  | "rejected"
  | "ready"
  | "awaiting_rider"
  | "claimed"
  | "in_transit"
  | "delivered";

const CUSTOMER_COPY: Record<
  Exclude<OrderEvent, "awaiting_rider">,
  (orderNum: number, businessName: string) => { title: string; body: string }
> = {
  accepted: (n, b) => ({
    title: `Pedido #${n} aceptado`,
    body: `${b} está preparando tu pedido.`,
  }),
  rejected: (n, b) => ({
    title: `Pedido #${n} rechazado`,
    body: `${b} no pudo tomar tu pedido. Si pagaste, te devolvemos.`,
  }),
  ready: (n, b) => ({
    title: `Pedido #${n} listo`,
    body: `Tu pedido en ${b} está esperando al rider.`,
  }),
  claimed: (n) => ({
    title: `Un rider tomó tu pedido #${n}`,
    body: `Está yendo a retirarlo al comercio.`,
  }),
  in_transit: (n) => ({
    title: `Pedido #${n} en camino`,
    body: `Tu rider ya salió. Llega en unos minutos.`,
  }),
  delivered: (n) => ({
    title: `Pedido #${n} entregado`,
    body: `¡Que lo disfrutes! Si querés, dejá una reseña.`,
  }),
};

// Look up customer + business + order_number for an order, then notify the
// customer with the copy that matches the event. Best-effort: failures are
// logged, the caller's order-state change is never blocked.
export async function notifyCustomer(
  orderId: string,
  event: Exclude<OrderEvent, "awaiting_rider">,
) {
  try {
    const admin = getAdminClient();
    const { data, error } = await admin
      .from("orders")
      .select("customer_id, order_number, business:businesses(name, slug)")
      .eq("id", orderId)
      .maybeSingle();
    if (error || !data) return;
    const biz = Array.isArray(data.business)
      ? data.business[0]
      : data.business;
    const businessName = biz?.name ?? "el comercio";
    const copy = CUSTOMER_COPY[event](Number(data.order_number), businessName);
    await sendPushToUser(data.customer_id, {
      ...copy,
      url: `/pedidos/${orderId}`,
      tag: `order:${orderId}`,
    });
  } catch (err) {
    console.error("notifyCustomer failed", err);
  }
}

// Notify the business owner that a new order is waiting for them to accept.
export async function notifyBusinessOwnerNewOrder(orderId: string) {
  try {
    const admin = getAdminClient();
    const { data, error } = await admin
      .from("orders")
      .select("order_number, total, business:businesses(slug, owner_id)")
      .eq("id", orderId)
      .maybeSingle();
    if (error || !data) return;
    const biz = Array.isArray(data.business)
      ? data.business[0]
      : data.business;
    if (!biz?.owner_id || !biz?.slug) return;
    await sendPushToUser(biz.owner_id, {
      title: `Nuevo pedido #${data.order_number}`,
      body: `Total ${formatARS(Number(data.total))} — confirmá para empezar.`,
      url: `/admin/${biz.slug}/pedidos/${orderId}`,
      tag: `new-order:${orderId}`,
      requireInteraction: true,
    });
  } catch (err) {
    console.error("notifyBusinessOwnerNewOrder failed", err);
  }
}

// Notify every rider whose status is 'active' and availability is 'online'
// that a pickup just became available.
export async function notifyRidersNewPickup(orderId: string) {
  try {
    const admin = getAdminClient();
    const [orderRes, ridersRes] = await Promise.all([
      admin
        .from("orders")
        .select(
          "order_number, delivery_fee, distance_km, business:businesses(name)",
        )
        .eq("id", orderId)
        .maybeSingle(),
      admin
        .from("riders")
        .select("user_id")
        .eq("status", "active")
        .eq("availability", "online"),
    ]);
    if (orderRes.error || !orderRes.data) return;
    if (ridersRes.error || !ridersRes.data || ridersRes.data.length === 0)
      return;
    const biz = Array.isArray(orderRes.data.business)
      ? orderRes.data.business[0]
      : orderRes.data.business;
    const fee = Number(orderRes.data.delivery_fee);
    const km = orderRes.data.distance_km
      ? Number(orderRes.data.distance_km).toFixed(1)
      : null;
    await sendPushToUsers(
      ridersRes.data.map((r) => r.user_id),
      {
        title: `Nuevo pedido disponible`,
        body: `${biz?.name ?? "Un comercio"}${km ? ` · ${km} km` : ""} — ganás ${formatARS(fee)}`,
        url: `/rider`,
        tag: `pickup:${orderId}`,
        requireInteraction: true,
      },
    );
  } catch (err) {
    console.error("notifyRidersNewPickup failed", err);
  }
}

function formatARS(n: number): string {
  return new Intl.NumberFormat("es-AR", {
    style: "currency",
    currency: "ARS",
    maximumFractionDigits: 0,
  }).format(n);
}
