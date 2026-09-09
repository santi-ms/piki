import "server-only";
import { orderCode } from "@/lib/order-code";
import { getAdminClient } from "@/lib/supabase/admin";
import { sendPushToUser, sendPushToUsers } from "./server";
import { sendTelegramToAdmin } from "@/lib/telegram/notify";
import { optionsLabel } from "@/lib/order-options";
import { mpServiceFee, orderTotalCharged } from "@/lib/utils";

type OrderEvent =
  | "accepted"
  | "rejected"
  | "ready"
  | "awaiting_rider"
  | "claimed"
  | "returned"
  | "picked_up"
  | "in_transit"
  | "delivered"
  | "cancelled"
  | "refunded"
  | "prep_extended";

const CUSTOMER_COPY: Record<
  Exclude<OrderEvent, "awaiting_rider" | "prep_extended">,
  (codigo: string, businessName: string) => { title: string; body: string }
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
  // El rider devolvió el pedido al pool. El cliente ya había recibido el
  // "un rider tomó tu pedido", así que sin este aviso queda esperando a
  // alguien que no va a llegar. Lo importante es que su comida no se perdió.
  returned: (n, b) => ({
    title: `Seguimos buscando rider para tu #${n}`,
    body: `El rider que lo tomó no pudo seguir. Tu pedido está en ${b} y ya lo ofrecimos al resto.`,
  }),
  picked_up: (n) => ({
    title: `Pedido #${n} retirado`,
    body: `El rider ya tiene tu pedido en mano y sale para tu dirección.`,
  }),
  in_transit: (n) => ({
    title: `Pedido #${n} en camino`,
    body: `Tu rider ya salió. Llega en unos minutos.`,
  }),
  delivered: (n) => ({
    title: `Pedido #${n} entregado`,
    body: `¡Que lo disfrutes! Si querés, dejá una reseña.`,
  }),
  // Cancelación de Piki sobre un pedido que ya estaba en marcha. Distinta de
  // "rejected": ahí el comercio no lo tomó, acá ya lo había aceptado y el
  // cliente lo estaba esperando.
  cancelled: (n, b) => ({
    title: `Pedido #${n} cancelado`,
    body: `Cancelamos tu pedido en ${b}. Si pagaste, te devolvemos la plata.`,
  }),
  // Cierre de un reembolso que no había salido en el momento de la
  // cancelación. Al cliente ya se le dijo "estamos gestionando tu devolución":
  // esto es el aviso de que efectivamente salió.
  refunded: (n) => ({
    title: `Devolución enviada — pedido #${n}`,
    body: `Ya te devolvimos la plata. Puede tardar de 24 a 72 hs en aparecer en tu cuenta.`,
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
        "customer_id, order_number, delivery_fee, total, payment_method, rejection_reason, external_delivery, business:businesses(name, slug)",
      )
      .eq("id", orderId)
      .maybeSingle();
    if (error || !data) return;
    const biz = Array.isArray(data.business)
      ? data.business[0]
      : data.business;
    const businessName = biz?.name ?? "el comercio";
    const copy = CUSTOMER_COPY[event](orderCode(orderId), businessName);

    // Cuando lo lleva el repartidor del comercio no hay ningún rider de Piki:
    // prometerle "tu rider" al cliente lo deja esperando a la persona
    // equivocada.
    const external = Boolean(data.external_delivery);
    // En Mercado Pago el cliente ya pagó todo online, envío incluido: no le
    // pedimos plata en la puerta. En efectivo paga el total ahí.
    const isCash = data.payment_method === "cash";
    const dueAtDoor = isCash ? Number(data.total ?? 0) : 0;
    if (event === "in_transit") {
      const quien = external ? businessName : "Tu rider";
      copy.body =
        dueAtDoor > 0
          ? `${quien} salió con tu pedido. Tené ${formatARS(dueAtDoor)} listos para pagar al recibirlo.`
          : `${quien} salió con tu pedido. Ya está todo pago — llega en unos minutos.`;
    }
    if (event === "ready" && external) {
      copy.body = `${businessName} ya lo tiene listo y sale con su repartidor.`;
    }

    // El rechazo es el peor momento del pedido: si el comercio dejó un
    // motivo, va en la notificación misma en vez de obligar a abrir la app
    // para enterarse de por qué se quedaron sin la cena.
    const reason = data.rejection_reason?.trim();
    if (event === "rejected" && reason) {
      copy.body = `${businessName}: ${reason}`;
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
      title: `Pedido #${orderCode(orderId)}: más demora`,
      body: `El comercio te avisó que va a tardar ${extraMinutes} min más.`,
      url: `/pedidos/${orderId}`,
      tag: `order:${orderId}`,
    });
  } catch (err) {
    console.error("notifyCustomerPrepExtended failed", err);
  }
}

/**
 * El aviso del comercio va al dueño Y a quien esté atendiendo el mostrador.
 *
 * Todos estos avisos se mandaban sólo a `owner_id`. Con el equipo cargado eso
 * dejaba sin enterarse justo a la persona que tiene que aceptar el pedido antes
 * de que se autocancele a los 15 minutos: el dueño puso un empleado para no
 * estar mirando el teléfono, y el push le seguía llegando sólo a él. Al
 * empleado no le quedaba más que tener el panel abierto, que es exactamente la
 * muleta que el push viene a reemplazar.
 *
 * Sale de business_staff, donde también están cargados los dueños, así que el
 * Set desduplica. Si el comercio no tiene equipo esto es el mismo envío de
 * antes más una consulta sobre índice.
 */
async function sendPushToEquipo(
  businessId: string | null | undefined,
  ownerId: string,
  payload: Parameters<typeof sendPushToUser>[1],
) {
  const destinatarios = new Set<string>([ownerId]);
  if (businessId) {
    const { data } = await getAdminClient()
      .from("business_staff")
      .select("user_id")
      .eq("business_id", businessId);
    for (const fila of data ?? []) destinatarios.add(fila.user_id);
  }
  await Promise.allSettled(
    [...destinatarios].map((uid) => sendPushToUser(uid, payload)),
  );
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
        `order_number, total, subtotal, delivery_fee, cash_service_fee, discount,
         payment_method,
         cash_change_for, customer_notes, customer_phone, delivery_address_snapshot,
         customer:profiles!orders_customer_id_fkey(full_name, phone),
         business:businesses(id, slug, owner_id, name, phone, street, number, neighborhood, city),
         items:order_items(product_name, quantity, subtotal, selected_options)`,
      )
      .eq("id", orderId)
      .maybeSingle();
    if (error || !data) return;
    const biz = Array.isArray(data.business)
      ? data.business[0]
      : data.business;
    if (!biz?.owner_id || !biz?.slug) return;
    const customer = Array.isArray(data.customer)
      ? data.customer[0]
      : data.customer;
    const adminUrl = `/admin/${biz.slug}/pedidos/${orderId}`;
    const siteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? "https://piki.ar";
    const pikiAdminUrl = `${siteUrl}/admin-piki/pedidos/${orderId}`;
    const pago = data.payment_method === "cash" ? "Efectivo" : "Mercado Pago";

    await Promise.allSettled([
      sendPushToEquipo(biz.id, biz.owner_id, {
        title: `Nuevo pedido #${orderCode(orderId)}`,
        body: `Total ${formatARS(Number(data.total))} — confirmá para empezar.`,
        url: adminUrl,
        tag: `new-order:${orderId}`,
        requireInteraction: true,
      }),
      notifyBusinessOwnerNewOrderWhatsApp(biz.phone, {
        businessName: biz.name,
        orderNumber: orderCode(orderId),
        total: Number(data.total),
        adminUrl,
      }),
      // Aviso al admin de Piki apenas entra el pedido, con TODO el detalle
      // (comercio + su tel/dirección, cliente + su tel/dirección, items y
      // montos) para poder gestionarlo sin abrir el panel. Telegram.
      sendTelegramToAdmin(
        buildNewOrderTelegram({
          orderNumber: Number(data.order_number),
          pago,
          cashChangeFor:
            data.cash_change_for != null ? Number(data.cash_change_for) : null,
          subtotal: Number(data.subtotal),
          deliveryFee: Number(data.delivery_fee),
          // El cargo de servicio se lista SIEMPRE, en efectivo y en MP.
          //
          // En efectivo ya viene dentro de orders.total y queda registrado en
          // cash_service_fee. En MP el cliente también lo paga, pero por fuera
          // de orders.total, así que hay que calcularlo con mpServiceFee() y
          // mostrar el total con orderTotalCharged() — si no, el aviso anuncia
          // menos plata de la que Mercado Pago realmente cobró (pedido #92:
          // decía $9.300 cuando el cliente pagó $10.230) y parece que el cargo
          // no se cobró. Listando las dos cosas las líneas siguen sumando.
          serviceFee:
            data.payment_method === "cash"
              ? Number(data.cash_service_fee ?? 0)
              : mpServiceFee(Number(data.subtotal)),
          discount: Number(data.discount ?? 0),
          total: orderTotalCharged({
            total: data.total,
            subtotal: data.subtotal,
            payment_method: data.payment_method,
          }),
          customerNotes: data.customer_notes ?? null,
          customerName: customer?.full_name ?? "Cliente",
          // El teléfono del pedido (snapshot al checkout) primero; el del
          // perfil como respaldo para pedidos viejos que no lo tengan.
          customerPhone: data.customer_phone ?? customer?.phone ?? null,
          deliveryAddress: (data.delivery_address_snapshot ?? {}) as Record<
            string,
            unknown
          >,
          businessName: biz.name,
          businessPhone: biz.phone ?? null,
          businessStreet: biz.street ?? null,
          businessNumber: biz.number ?? null,
          businessNeighborhood: biz.neighborhood ?? null,
          businessCity: biz.city ?? null,
          items: (data.items ?? []) as Array<{
            product_name: string;
            quantity: number;
            subtotal: number;
            selected_options: unknown;
          }>,
          orderUrl: pikiAdminUrl,
        }),
      ),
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
  input: { businessName: string; orderNumber: string; total: number; adminUrl: string },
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
      .select("order_number, business:businesses(id, slug, owner_id)")
      .eq("id", orderId)
      .maybeSingle();
    if (error || !data) return;
    const biz = Array.isArray(data.business) ? data.business[0] : data.business;
    if (!biz?.owner_id || !biz?.slug) return;
    await sendPushToEquipo(biz.id, biz.owner_id, {
      title: `Pedido #${orderCode(orderId)} cancelado`,
      body: `El cliente canceló este pedido.`,
      url: `/admin/${biz.slug}/pedidos/${orderId}`,
      tag: `cancel:${orderId}`,
    });
  } catch (err) {
    console.error("notifyBusinessOwnerCancelled failed", err);
  }
}

// El pedido se canceló solo, sin que el comercio ni el cliente toquen nada.
// Es el único caso donde el cliente puede quedarse esperando comida que ya
// nadie está haciendo, así que el aviso es obligatorio — y si había pagado,
// lo primero que quiere saber es dónde está su plata. Se llama DESPUÉS de
// intentar el reembolso, para poder decirle cuál de los dos escenarios le
// tocó en vez de prometerle una devolución que quizás falló.
export async function notifyCustomerAutoCancelled(orderId: string) {
  try {
    const admin = getAdminClient();
    const { data, error } = await admin
      .from("orders")
      .select(
        "customer_id, order_number, payment_method, payment_status, refund_failed_at, business:businesses(name)",
      )
      .eq("id", orderId)
      .maybeSingle();
    if (error || !data) return;
    const biz = Array.isArray(data.business) ? data.business[0] : data.business;
    const businessName = biz?.name ?? "El comercio";

    const hadMoney = data.payment_method === "mercadopago";
    let tail = "No se te cobró nada.";
    if (hadMoney && data.payment_status === "refunded") {
      tail =
        "Ya pedimos la devolución: la plata vuelve a tu cuenta en 24 a 72 hs.";
    } else if (hadMoney && data.refund_failed_at) {
      tail = "Estamos gestionando tu devolución — te escribimos hoy mismo.";
    }

    await sendPushToUser(data.customer_id, {
      title: `Pedido #${orderCode(orderId)} cancelado`,
      body: `${businessName} no lo confirmó a tiempo. ${tail}`,
      url: `/pedidos/${orderId}`,
      tag: `order:${orderId}`,
    });
  } catch (err) {
    console.error("notifyCustomerAutoCancelled failed", err);
  }
}

// El comercio perdió una venta por no contestar. Se lo decimos con el motivo
// explícito: sin esto el pedido simplemente desaparece de su pantalla y
// asumen que fue un error de la app.
export async function notifyBusinessOrderExpired(orderId: string) {
  try {
    const admin = getAdminClient();
    const { data, error } = await admin
      .from("orders")
      .select(
        "order_number, payment_method, payment_status, business:businesses(id, slug, owner_id)",
      )
      .eq("id", orderId)
      .maybeSingle();
    if (error || !data) return;
    const biz = Array.isArray(data.business) ? data.business[0] : data.business;
    if (!biz?.owner_id || !biz?.slug) return;

    const refunded =
      data.payment_method === "mercadopago" &&
      (data.payment_status === "refunded" || data.payment_status === "paid");

    await sendPushToEquipo(biz.id, biz.owner_id, {
      title: `Perdiste el pedido #${orderCode(orderId)}`,
      body: refunded
        ? "Se canceló solo porque no lo confirmaste a tiempo y le devolvimos la plata al cliente."
        : "Se canceló solo porque no lo confirmaste a tiempo.",
      url: `/admin/${biz.slug}/pedidos/${orderId}`,
      tag: `cancel:${orderId}`,
    });
  } catch (err) {
    console.error("notifyBusinessOrderExpired failed", err);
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
        "order_number, business:businesses(id, slug, owner_id), rider:riders(user:profiles!riders_user_id_fkey(full_name))",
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
    await sendPushToEquipo(biz.id, biz.owner_id, {
      title: `Pedido #${orderCode(orderId)}: rider asignado`,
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
      .select("order_number, business:businesses(id, slug, owner_id)")
      .eq("id", orderId)
      .maybeSingle();
    if (error || !data) return;
    const biz = Array.isArray(data.business) ? data.business[0] : data.business;
    if (!biz?.owner_id || !biz?.slug) return;
    await sendPushToEquipo(biz.id, biz.owner_id, {
      title: `Pedido #${orderCode(orderId)}: el rider lo devolvió`,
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
      .select("order_number, business:businesses(id, slug, owner_id)")
      .eq("id", orderId)
      .maybeSingle();
    if (error || !data) return;
    const biz = Array.isArray(data.business) ? data.business[0] : data.business;
    if (!biz?.owner_id || !biz?.slug) return;
    await sendPushToEquipo(biz.id, biz.owner_id, {
      title: `Pedido #${orderCode(orderId)}: el rider llegó`,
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
    //
    // El conteo y el envío van por separado a propósito:
    //
    // - Se ENVÍA a todos los riders activos de la ciudad, online u offline. La
    //   presencia se apaga sola cuando la app deja de latir (celular en el
    //   bolsillo, pantalla apagada, pestaña en segundo plano), así que filtrar
    //   el push por 'online' dejaba afuera justo al rider al que la
    //   notificación lo habría despertado. Una push a alguien que no está
    //   trabajando cuesta nada; un pedido sin repartidor cuesta el pedido.
    //
    // - Se CUENTA solo a los online para decidir si Piki tiene que intervenir.
    //   Ese número es el que responde "¿hay alguien laburando ahora?", que es
    //   la pregunta que dispara el aviso de sin rider.
    let ridersQuery = admin
      .from("riders")
      .select("user_id, availability")
      .eq("status", "active");
    if (biz?.city_id) ridersQuery = ridersQuery.eq("city_id", biz.city_id);
    const ridersRes = await ridersQuery;
    if (ridersRes.error) return;
    const onlineRiders = (ridersRes.data ?? []).filter(
      (r) => r.availability === "online",
    ).length;

    const fee = Number(orderRes.data.delivery_fee);
    const km = orderRes.data.distance_km
      ? Number(orderRes.data.distance_km).toFixed(1)
      : null;

    // El push sale igual aunque no haya nadie online: puede despertar a un
    // rider que la app dio por offline sin que él dejara de trabajar.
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

    // Queda registrado para que el barrido sepa cuándo volver a ofrecerlo si
    // sigue sin repartidor. Sin esta marca, el pedido se anunciaba una sola vez
    // y el rider que se conectaba después no se enteraba nunca.
    await admin
      .from("orders")
      .update({ last_offered_at: new Date().toISOString() })
      .eq("id", orderId);

    // Nadie marcado como online: además del push, se avisa a Piki para que
    // coordine una entrega externa sin esperar a ver si alguien pica. El aviso
    // de "nuevo pedido" al admin ya salió al crearse (notifyBusinessOwnerNewOrder),
    // así que acá va sólo el crítico de "sin rider".
    if (onlineRiders === 0) {
      await notifyAdminNoRider(orderId, {
        orderNumber: Number(orderRes.data.order_number),
        businessName: biz?.name ?? "Un comercio",
        deliveryFee: fee,
        km,
      });
    }
  } catch (err) {
    console.error("notifyRidersNewPickup failed", err);
  }
}

// Avisar al admin de Piki que un pedido entró al pool sin riders online, para
// que coordine una entrega externa (y la marque con el toggle de entrega
// externa en el panel). Telegram (principal) + push (respaldo), en paralelo y
// best-effort. Igual el pedido aparece en vivo en /admin-piki/pedidos (realtime).
async function notifyAdminNoRider(
  orderId: string,
  input: {
    orderNumber: number;
    businessName: string;
    deliveryFee: number;
    km: string | null;
  },
) {
  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? "https://piki.ar";
  const orderUrl = `${siteUrl}/admin-piki/pedidos/${orderId}`;
  const bizLine = `${escapeHtml(input.businessName)}${input.km ? ` · ${input.km} km` : ""} · envío ${formatARS(input.deliveryFee)}`;
  const text =
    `⚠️ <b>Pedido #${input.orderNumber} sin rider</b>\n` +
    `${bizLine}\n` +
    `No hay repartidores online — coordiná una entrega externa 👉 <a href="${orderUrl}">ver pedido</a>`;

  const admin = getAdminClient();
  const { data: admins } = await admin
    .from("profiles")
    .select("id")
    .eq("role", "admin");
  const adminIds = (admins ?? []).map((a) => a.id);

  await Promise.allSettled([
    sendTelegramToAdmin(text),
    adminIds.length > 0
      ? sendPushToUsers(adminIds, {
          title: `Pedido #${input.orderNumber} sin rider`,
          body: `${input.businessName} no tiene repartidores online. Coordiná una entrega externa.`,
          url: `/admin-piki/pedidos/${orderId}`,
          tag: `no-rider:${orderId}`,
          requireInteraction: true,
        })
      : Promise.resolve(),
  ]);
}

// Escape mínimo para el parse_mode HTML de Telegram (nombres de comercio con
// &, <, > romperían el markup).
function escapeHtml(s: string): string {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

// Arma el mensaje de Telegram del pedido nuevo con todo el detalle: comercio
// (nombre + tel + dirección), cliente (nombre + tel + dirección de entrega),
// items y montos. parse_mode HTML.
function buildNewOrderTelegram(o: {
  orderNumber: number;
  pago: string;
  cashChangeFor: number | null;
  subtotal: number;
  deliveryFee: number;
  serviceFee: number;
  discount: number;
  total: number;
  customerNotes: string | null;
  customerName: string;
  customerPhone: string | null;
  deliveryAddress: Record<string, unknown>;
  businessName: string;
  businessPhone: string | null;
  businessStreet: string | null;
  businessNumber: string | null;
  businessNeighborhood: string | null;
  businessCity: string | null;
  items: Array<{
    product_name: string;
    quantity: number;
    subtotal: number;
    selected_options?: unknown;
  }>;
  orderUrl: string;
}): string {
  const a = o.deliveryAddress;
  const str = (v: unknown) => (v == null ? "" : String(v));

  const deliveryLine = [
    [str(a.street), str(a.number)].filter(Boolean).join(" "),
    a.apartment ? `dto ${str(a.apartment)}` : "",
    str(a.neighborhood),
  ]
    .filter(Boolean)
    .join(" · ");
  const deliveryRef = a.reference
    ? `\n   ↳ ${escapeHtml(str(a.reference))}`
    : "";

  const bizAddr = [
    [str(o.businessStreet), str(o.businessNumber)].filter(Boolean).join(" "),
    str(o.businessNeighborhood),
    str(o.businessCity),
  ]
    .filter(Boolean)
    .join(" · ");

  const itemsList = o.items.length
    ? o.items
        .map((it) => {
          const opts = optionsLabel(it.selected_options);
          const optsLine = opts ? `\n   ↳ ${escapeHtml(opts)}` : "";
          return ` • ${it.quantity}× ${escapeHtml(it.product_name)} — ${formatARS(Number(it.subtotal))}${optsLine}`;
        })
        .join("\n")
    : " • (sin items)";

  const cambio = o.cashChangeFor
    ? ` · cambio para ${formatARS(o.cashChangeFor)}`
    : "";

  return (
    `🛎️ <b>Nuevo pedido #${o.orderNumber}</b>\n\n` +
    `🏪 <b>${escapeHtml(o.businessName)}</b>\n` +
    `   📞 ${escapeHtml(o.businessPhone ?? "—")}` +
    (bizAddr ? `\n   📍 ${escapeHtml(bizAddr)}` : "") +
    `\n\n` +
    `👤 <b>${escapeHtml(o.customerName)}</b>\n` +
    `   📞 ${escapeHtml(o.customerPhone ?? "sin teléfono")}\n` +
    `   📍 ${escapeHtml(deliveryLine || "—")}${deliveryRef}\n\n` +
    `🛒 <b>Pedido</b>\n${itemsList}\n` +
    (o.customerNotes ? `📝 ${escapeHtml(o.customerNotes)}\n` : "") +
    `\n💵 Subtotal ${formatARS(o.subtotal)} · Envío ${formatARS(o.deliveryFee)}\n` +
    (o.serviceFee > 0 ? `➕ Cargo de servicio ${formatARS(o.serviceFee)}\n` : "") +
    (o.discount > 0 ? `🎟️ Descuento −${formatARS(o.discount)}\n` : "") +
    `💰 <b>Total ${formatARS(o.total)}</b> · ${o.pago}${cambio}\n\n` +
    `👉 <a href="${o.orderUrl}">ver / gestionar pedido</a>`
  );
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
        "id, user_id, order_id, order:orders(order_number, business:businesses(id, name, slug, owner_id))",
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
      ? `Nuevo mensaje · Pedido #${orderCode(conv.order_id)}`
      : `${biz.name} te escribió`;
    const payload = {
      title,
      body: preview.slice(0, 140),
      url,
      tag: `chat:${conversationId}`,
    };
    // Cuando escribe el cliente, el mensaje es sobre un pedido que se está
    // preparando: le tiene que llegar a quien lo está preparando, no sólo al
    // dueño. Al revés no: la respuesta del comercio va al cliente y nada más.
    if (senderIsCustomer) {
      await sendPushToEquipo(biz.id, recipientId, payload);
    } else {
      await sendPushToUser(recipientId, payload);
    }
  } catch (err) {
    console.error("notifyChatMessage failed", err);
  }
}
