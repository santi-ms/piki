import "server-only";
import { getAdminClient } from "@/lib/supabase/admin";
import { sendPushToUser, sendPushToUsers } from "./server";
import { sendTelegramToAdmin } from "@/lib/telegram/notify";

type OrderEvent =
  | "accepted"
  | "rejected"
  | "ready"
  | "awaiting_rider"
  | "claimed"
  | "in_transit"
  | "delivered"
  | "prep_extended";

const CUSTOMER_COPY: Record<
  Exclude<OrderEvent, "awaiting_rider" | "prep_extended">,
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
  event: Exclude<OrderEvent, "awaiting_rider" | "prep_extended">,
) {
  try {
    const admin = getAdminClient();
    const { data, error } = await admin
      .from("orders")
      .select(
        "customer_id, order_number, delivery_fee, business:businesses(name, slug)",
      )
      .eq("id", orderId)
      .maybeSingle();
    if (error || !data) return;
    const biz = Array.isArray(data.business)
      ? data.business[0]
      : data.business;
    const businessName = biz?.name ?? "el comercio";
    const copy = CUSTOMER_COPY[event](Number(data.order_number), businessName);

    // El envío se le paga al rider en la entrega (efectivo o transferencia,
    // a elección del cliente). En el momento "en camino" se lo recordamos con
    // el monto exacto para que no lo agarre desprevenido. Mismo criterio que
    // el aviso del checkout y del seguimiento: solo si hay envío a pagar.
    const deliveryFee = Number(data.delivery_fee ?? 0);
    if (event === "in_transit" && deliveryFee > 0) {
      copy.body = `Tu rider ya salió. Tené ${formatARS(deliveryFee)} listos para el envío (efectivo o transferencia).`;
    }

    await sendPushToUser(data.customer_id, {
      ...copy,
      url: `/pedidos/${orderId}`,
      tag: `order:${orderId}`,
    });
  } catch (err) {
    console.error("notifyCustomer failed", err);
  }
}

// Variant of notifyCustomer used when the comercio extends prep time. The
// minute amount is dynamic so we keep the copy out of CUSTOMER_COPY.
export async function notifyCustomerPrepExtended(
  orderId: string,
  extraMinutes: number,
) {
  try {
    const admin = getAdminClient();
    const { data, error } = await admin
      .from("orders")
      .select("customer_id, order_number")
      .eq("id", orderId)
      .maybeSingle();
    if (error || !data) return;
    await sendPushToUser(data.customer_id, {
      title: `Pedido #${data.order_number}: más demora`,
      body: `El comercio te avisó que va a tardar ${extraMinutes} min más.`,
      url: `/pedidos/${orderId}`,
      tag: `order:${orderId}`,
    });
  } catch (err) {
    console.error("notifyCustomerPrepExtended failed", err);
  }
}

// Notify the business owner that a new order is waiting for them to accept.
// Sends both the push notification and a WhatsApp nudge (via an n8n
// webhook) in parallel — the comercio only has 15 minutes to accept before
// the order auto-cancels, and push alone depends on them having granted
// browser notification permission, which not everyone does.
export async function notifyBusinessOwnerNewOrder(orderId: string) {
  try {
    const admin = getAdminClient();
    const { data, error } = await admin
      .from("orders")
      .select(
        "order_number, total, business:businesses(slug, owner_id, name, phone)",
      )
      .eq("id", orderId)
      .maybeSingle();
    if (error || !data) return;
    const biz = Array.isArray(data.business)
      ? data.business[0]
      : data.business;
    if (!biz?.owner_id || !biz?.slug) return;
    const adminUrl = `/admin/${biz.slug}/pedidos/${orderId}`;
    await Promise.allSettled([
      sendPushToUser(biz.owner_id, {
        title: `Nuevo pedido #${data.order_number}`,
        body: `Total ${formatARS(Number(data.total))} — confirmá para empezar.`,
        url: adminUrl,
        tag: `new-order:${orderId}`,
        requireInteraction: true,
      }),
      notifyBusinessOwnerNewOrderWhatsApp(biz.phone, {
        businessName: biz.name,
        orderNumber: Number(data.order_number),
        total: Number(data.total),
        adminUrl,
      }),
    ]);
  } catch (err) {
    console.error("notifyBusinessOwnerNewOrder failed", err);
  }
}

// Best-effort ping to the n8n workflow that sends the actual WhatsApp
// message via WAHA. No-op if the env var isn't set (dev/local) or the
// business has no phone on file. Bounded to 5s so a slow/unreachable n8n
// host never meaningfully delays the checkout/webhook response that calls
// notifyBusinessOwnerNewOrder.
async function notifyBusinessOwnerNewOrderWhatsApp(
  businessPhone: string | null | undefined,
  input: { businessName: string; orderNumber: number; total: number; adminUrl: string },
): Promise<void> {
  const webhookUrl = process.env.N8N_NEW_ORDER_WEBHOOK_URL;
  if (!webhookUrl || !businessPhone) return;
  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? "https://piki.ar";
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 5000);
  try {
    await fetch(webhookUrl, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...(process.env.N8N_WEBHOOK_SECRET
          ? { "x-piki-webhook-secret": process.env.N8N_WEBHOOK_SECRET }
          : {}),
      },
      body: JSON.stringify({
        business_phone: businessPhone,
        business_name: input.businessName,
        order_number: input.orderNumber,
        total: input.total,
        admin_url: `${siteUrl}${input.adminUrl}`,
      }),
      signal: controller.signal,
    });
  } catch (err) {
    console.error("notifyBusinessOwnerNewOrderWhatsApp failed", err);
  } finally {
    clearTimeout(timeout);
  }
}

// Notify the business owner that the customer cancelled the order. Fires
// after customer_cancel_order succeeds. Best-effort; failures only logged.
export async function notifyBusinessOwnerCancelled(orderId: string) {
  try {
    const admin = getAdminClient();
    const { data, error } = await admin
      .from("orders")
      .select("order_number, business:businesses(slug, owner_id)")
      .eq("id", orderId)
      .maybeSingle();
    if (error || !data) return;
    const biz = Array.isArray(data.business) ? data.business[0] : data.business;
    if (!biz?.owner_id || !biz?.slug) return;
    await sendPushToUser(biz.owner_id, {
      title: `Pedido #${data.order_number} cancelado`,
      body: `El cliente canceló este pedido.`,
      url: `/admin/${biz.slug}/pedidos/${orderId}`,
      tag: `cancel:${orderId}`,
    });
  } catch (err) {
    console.error("notifyBusinessOwnerCancelled failed", err);
  }
}

// Notify the comercio when a rider claims their pending pickup, so they
// know who's coming to retire the order.
export async function notifyBusinessRiderClaimed(orderId: string) {
  try {
    const admin = getAdminClient();
    const { data, error } = await admin
      .from("orders")
      .select(
        "order_number, business:businesses(slug, owner_id), rider:riders(user:profiles!riders_user_id_fkey(full_name))",
      )
      .eq("id", orderId)
      .maybeSingle();
    if (error || !data) return;
    const biz = Array.isArray(data.business) ? data.business[0] : data.business;
    if (!biz?.owner_id || !biz?.slug) return;
    const rider = Array.isArray(data.rider) ? data.rider[0] : data.rider;
    const riderUser = rider
      ? Array.isArray(rider.user)
        ? rider.user[0]
        : rider.user
      : null;
    const name = riderUser?.full_name ?? "Un rider";
    await sendPushToUser(biz.owner_id, {
      title: `Pedido #${data.order_number}: rider asignado`,
      body: `${name} va a pasar a retirarlo.`,
      url: `/admin/${biz.slug}/pedidos/${orderId}`,
      tag: `rider-claim:${orderId}`,
    });
  } catch (err) {
    console.error("notifyBusinessRiderClaimed failed", err);
  }
}

// Notify the business owner that the assigned rider returned the order to
// the pool. We immediately broadcast to other riders so the rotation is
// fast for the comercio.
export async function notifyBusinessOwnerRiderReturned(orderId: string) {
  try {
    const admin = getAdminClient();
    const { data, error } = await admin
      .from("orders")
      .select("order_number, business:businesses(slug, owner_id)")
      .eq("id", orderId)
      .maybeSingle();
    if (error || !data) return;
    const biz = Array.isArray(data.business) ? data.business[0] : data.business;
    if (!biz?.owner_id || !biz?.slug) return;
    await sendPushToUser(biz.owner_id, {
      title: `Pedido #${data.order_number}: el rider lo devolvió`,
      body: `Estamos buscando otro rider. Te avisamos apenas alguien lo tome.`,
      url: `/admin/${biz.slug}/pedidos/${orderId}`,
      tag: `rider-returned:${orderId}`,
    });
  } catch (err) {
    console.error("notifyBusinessOwnerRiderReturned failed", err);
  }
}

// Notify the business owner that the rider arrived at the comercio and is
// waiting for the order to be ready.
export async function notifyBusinessRiderArrived(orderId: string) {
  try {
    const admin = getAdminClient();
    const { data, error } = await admin
      .from("orders")
      .select("order_number, business:businesses(slug, owner_id)")
      .eq("id", orderId)
      .maybeSingle();
    if (error || !data) return;
    const biz = Array.isArray(data.business) ? data.business[0] : data.business;
    if (!biz?.owner_id || !biz?.slug) return;
    await sendPushToUser(biz.owner_id, {
      title: `Pedido #${data.order_number}: el rider llegó`,
      body: `Apenas esté listo, entregáselo.`,
      url: `/admin/${biz.slug}/pedidos/${orderId}`,
      tag: `rider-arrived:${orderId}`,
    });
  } catch (err) {
    console.error("notifyBusinessRiderArrived failed", err);
  }
}

// Notify every rider whose status is 'active' and availability is 'online'
// that a pickup just became available.
export async function notifyRidersNewPickup(orderId: string) {
  try {
    const admin = getAdminClient();
    const orderRes = await admin
      .from("orders")
      .select(
        "order_number, delivery_fee, distance_km, business:businesses(name, city_id)",
      )
      .eq("id", orderId)
      .maybeSingle();
    if (orderRes.error || !orderRes.data) return;
    const biz = Array.isArray(orderRes.data.business)
      ? orderRes.data.business[0]
      : orderRes.data.business;

    // Solo avisamos a riders de la misma ciudad que el comercio. Si el
    // comercio no tiene ciudad asignada (datos legacy), no filtramos.
    let ridersQuery = admin
      .from("riders")
      .select("user_id")
      .eq("status", "active")
      .eq("availability", "online");
    if (biz?.city_id) ridersQuery = ridersQuery.eq("city_id", biz.city_id);
    const ridersRes = await ridersQuery;
    if (ridersRes.error) return;
    const onlineRiders = ridersRes.data?.length ?? 0;

    const fee = Number(orderRes.data.delivery_fee);
    const km = orderRes.data.distance_km
      ? Number(orderRes.data.distance_km).toFixed(1)
      : null;

    // Avisamos al admin de TODOS los pedidos que entran al pool (haya o no
    // riders online) por Telegram, para tener visibilidad total. El mensaje
    // aclara si hay que coordinar una entrega externa. El push al admin queda
    // reservado para el caso crítico sin riders (dentro de notifyAdminOrder).
    await notifyAdminOrder(orderId, {
      orderNumber: Number(orderRes.data.order_number),
      businessName: biz?.name ?? "Un comercio",
      onlineRiders,
      deliveryFee: fee,
      km,
    });

    // Sin riders online no hay a quién pushearle el pickup; ya avisamos al
    // admin arriba para que coordine una entrega externa.
    if (onlineRiders === 0) return;

    await sendPushToUsers(
      (ridersRes.data ?? []).map((r) => r.user_id),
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

// Avisar al admin de Piki de un pedido que entró al pool de riders, para tener
// visibilidad de todos los pedidos. Telegram siempre (canal principal,
// instantáneo, no depende de permisos del navegador); el mensaje aclara si hay
// que coordinar una entrega externa (0 riders online) o si ya se les avisó a
// los riders. El push al admin se manda SOLO en el caso crítico sin riders,
// para no saturar. Best-effort; igual el pedido aparece en vivo en
// /admin-piki/pedidos (realtime).
async function notifyAdminOrder(
  orderId: string,
  input: {
    orderNumber: number;
    businessName: string;
    onlineRiders: number;
    deliveryFee: number;
    km: string | null;
  },
) {
  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? "https://piki.ar";
  const orderUrl = `${siteUrl}/admin-piki/pedidos/${orderId}`;
  const noRider = input.onlineRiders === 0;
  const bizLine = `${escapeHtml(input.businessName)}${input.km ? ` · ${input.km} km` : ""} · envío ${formatARS(input.deliveryFee)}`;

  const text = noRider
    ? `⚠️ <b>Pedido #${input.orderNumber} sin rider</b>\n` +
      `${bizLine}\n` +
      `No hay repartidores online — coordiná una entrega externa 👉 <a href="${orderUrl}">ver pedido</a>`
    : `🛵 <b>Pedido #${input.orderNumber} listo para entregar</b>\n` +
      `${bizLine}\n` +
      `${input.onlineRiders} rider(s) online, ya se les avisó 👉 <a href="${orderUrl}">ver pedido</a>`;

  const tasks: Promise<unknown>[] = [sendTelegramToAdmin(text)];

  // Push al admin sólo cuando no hay riders (caso crítico que requiere acción).
  if (noRider) {
    const admin = getAdminClient();
    const { data: admins } = await admin
      .from("profiles")
      .select("id")
      .eq("role", "admin");
    const adminIds = (admins ?? []).map((a) => a.id);
    if (adminIds.length > 0) {
      tasks.push(
        sendPushToUsers(adminIds, {
          title: `Pedido #${input.orderNumber} sin rider`,
          body: `${input.businessName} no tiene repartidores online. Coordiná una entrega externa.`,
          url: `/admin-piki/pedidos/${orderId}`,
          tag: `no-rider:${orderId}`,
          requireInteraction: true,
        }),
      );
    }
  }

  await Promise.allSettled(tasks);
}

// Escape mínimo para el parse_mode HTML de Telegram (nombres de comercio con
// &, <, > romperían el markup).
function escapeHtml(s: string): string {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

function formatARS(n: number): string {
  return new Intl.NumberFormat("es-AR", {
    style: "currency",
    currency: "ARS",
    maximumFractionDigits: 0,
  }).format(n);
}

// Notify the other party of a chat conversation about a new message. The
// sender is whoever just wrote (so we skip them), the receiver depends on
// the conversation type:
//   - order chat: customer<->business owner.
//   - support chat (order_id IS NULL): customer<->admin.
export async function notifyChatMessage(
  conversationId: string,
  senderId: string,
  preview: string,
) {
  try {
    const admin = getAdminClient();
    const { data: conv, error } = await admin
      .from("chat_conversations")
      .select(
        "id, user_id, order_id, order:orders(order_number, business:businesses(name, slug, owner_id))",
      )
      .eq("id", conversationId)
      .maybeSingle();
    if (error || !conv) return;

    // Support thread: order_id IS NULL. Sender is either the customer or the
    // admin; route accordingly.
    if (!conv.order_id) {
      const senderIsCustomer = senderId === conv.user_id;
      let recipientId: string | null;
      let url: string;
      let title: string;
      if (senderIsCustomer) {
        // Find the (single) admin to push to. Multiple admins: push to all.
        const { data: admins } = await admin
          .from("profiles")
          .select("id, full_name")
          .eq("role", "admin");
        const adminIds = (admins ?? [])
          .map((a) => a.id)
          .filter((id) => id !== senderId);
        if (adminIds.length === 0) return;
        // Look up sender name for the title.
        const { data: senderProfile } = await admin
          .from("profiles")
          .select("full_name")
          .eq("id", senderId)
          .maybeSingle();
        const senderName = senderProfile?.full_name ?? "Un usuario";
        await sendPushToUsers(adminIds, {
          title: `Soporte · ${senderName}`,
          body: preview.slice(0, 140),
          url: `/admin-piki/soporte/${conversationId}`,
          tag: `support:${conversationId}`,
        });
        return;
      }
      // Sender is admin → push to the conversation owner (the customer).
      recipientId = conv.user_id;
      if (!recipientId || recipientId === senderId) return;
      url = `/perfil/soporte`;
      title = `Equipo Piki te respondió`;
      await sendPushToUser(recipientId, {
        title,
        body: preview.slice(0, 140),
        url,
        tag: `support:${conversationId}`,
      });
      return;
    }

    const order = Array.isArray(conv.order) ? conv.order[0] : conv.order;
    const biz = order
      ? Array.isArray(order.business)
        ? order.business[0]
        : order.business
      : null;
    if (!order || !biz) return;

    const senderIsCustomer = senderId === conv.user_id;
    const recipientId = senderIsCustomer ? biz.owner_id : conv.user_id;
    if (!recipientId || recipientId === senderId) return;
    const url = senderIsCustomer
      ? `/admin/${biz.slug}/pedidos/${conv.order_id}`
      : `/pedidos/${conv.order_id}`;
    const title = senderIsCustomer
      ? `Nuevo mensaje · Pedido #${order.order_number}`
      : `${biz.name} te escribió`;
    await sendPushToUser(recipientId, {
      title,
      body: preview.slice(0, 140),
      url,
      tag: `chat:${conversationId}`,
    });
  } catch (err) {
    console.error("notifyChatMessage failed", err);
  }
}
