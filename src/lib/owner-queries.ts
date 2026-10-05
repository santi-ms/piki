import "server-only";
import { cache } from "react";
import { notFound, redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getAdminClient } from "@/lib/supabase/admin";
import { getCurrentUser, getCurrentUserWithRole } from "@/lib/supabase/auth";
import {
  calculateDeliveryFee,
  mpServiceFee,
  orderTotalCharged,
} from "@/lib/utils";

/**
 * Qué rol tiene la persona en un comercio.
 *
 * `owner` puede todo; `staff` sólo opera pedidos. La distinción la hace de
 * verdad la base —las políticas de products, horarios y datos del comercio
 * siguen exigiendo ser dueño, y el panel corre con la sesión del usuario— así
 * que esto es para decidir qué mostrar, no para proteger nada.
 */
export type RolEnComercio = "owner" | "staff";

export async function getMyBusinesses() {
  const user = await getCurrentUser();
  if (!user) return [];
  const supabase = await createClient();
  // Los comercios donde soy dueño Y donde soy empleado. Antes esto filtraba
  // sólo por owner_id, así que un empleado con el vínculo cargado entraba al
  // panel y no veía ningún local.
  const [{ data: propios, error: e1 }, { data: comoEmpleado, error: e2 }] =
    await Promise.all([
      supabase
        .from("businesses")
        .select(
          "id, slug, name, cover_url, status, is_open_now, rating_avg, rating_count",
        )
        .eq("owner_id", user.id),
      supabase
        .from("business_staff")
        .select(
          `business:businesses!inner (
             id, slug, name, cover_url, status, is_open_now, rating_avg, rating_count
           )`,
        )
        .eq("user_id", user.id),
    ]);
  if (e1) throw e1;
  if (e2) throw e2;

  const porId = new Map<string, NonNullable<typeof propios>[number]>();
  for (const b of propios ?? []) porId.set(b.id, b);
  for (const fila of comoEmpleado ?? []) {
    const b = fila.business as unknown as NonNullable<typeof propios>[number];
    if (b) porId.set(b.id, b);
  }
  return [...porId.values()].sort((a, b) => a.name.localeCompare(b.name, "es"));
}

/**
 * ¿Es dueño de este comercio, o un empleado invitado?
 *
 * Se pregunta a la base y no se deduce de `owner_id` porque un comercio puede
 * tener más de un dueño cargado en el equipo.
 */
export async function getRolEnComercio(
  businessId: string,
): Promise<RolEnComercio | null> {
  const user = await getCurrentUser();
  if (!user) return null;
  const supabase = await createClient();
  const { data } = await supabase.rpc("es_dueno_comercio", {
    p_business_id: businessId,
  });
  if (data === true) return "owner";
  const { data: vinculo } = await supabase
    .from("business_staff")
    .select("role")
    .eq("business_id", businessId)
    .eq("user_id", user.id)
    .maybeSingle();
  return vinculo ? "staff" : null;
}

/**
 * Pantalla sólo para el dueño: devuelve el comercio, o saca al empleado.
 *
 * No es cosmética. Varias consultas del panel corren con getAdminClient()
 * —service-role— así que la RLS NO las filtra: un empleado que escribiera
 * /admin/<slug>/ingresos a mano le vería al dueño la facturación, las
 * liquidaciones y la comisión. Esconder el link del menú no alcanzaba.
 *
 * Va acá y no repetido en cada pantalla para que la próxima sección del panel
 * herede la decisión en vez de olvidársela.
 */
export async function soloDueno(
  slug: string,
  opciones?: { withLocation?: boolean },
) {
  const business = await getMyBusinessBySlug(slug, opciones);
  if (!business) notFound();
  if ((await getRolEnComercio(business.id)) === "staff") {
    redirect(`/admin/${slug}`);
  }
  return business;
}

/**
 * Lo mismo que soloDueno(), pero para server actions.
 *
 * Una server action no puede hacer redirect() y devolver un error al cliente:
 * necesita contestar. Devuelve el comercio si es de esta persona, o null.
 *
 * Hace falta porque esconder el botón no protege nada — una server action se
 * puede invocar por POST desde cualquier pantalla, sin pasar nunca por la que
 * la dibuja. La RLS tapa las que escriben en tablas del comercio; no tapa las
 * que gastan plata afuera, como el escaneo de carta con IA.
 */
export async function comercioSiSoyDueno(slug: string) {
  const business = await getMyBusinessBySlug(slug);
  if (!business) return null;
  if ((await getRolEnComercio(business.id)) === "staff") return null;
  return business;
}

/**
 * ¿Esta persona trabaja en algún comercio?
 *
 * El empleado se registra en Piki como cualquier cliente, así que su `role`
 * sigue siendo "customer" y ni el cajón lateral ni Perfil le ofrecían el panel:
 * después de canjear el código no tenía cómo volver a entrar salvo escribiendo
 * /admin a mano.
 *
 * No le tocamos el `role` a "business" —que sería más barato— porque eso lo
 * echaría del inicio de la app (ver inicio/page.tsx) y el empleado también
 * pide comida. Es un count sobre índice, sin filas de vuelta, y va cacheado
 * por request.
 */
export const trabajaEnComercio = cache(async (): Promise<boolean> => {
  const user = await getCurrentUser();
  if (!user) return false;
  const supabase = await createClient();
  const { count } = await supabase
    .from("business_staff")
    .select("business_id", { count: "exact", head: true })
    .eq("user_id", user.id);
  return (count ?? 0) > 0;
});

/**
 * El comercio del panel, buscado por slug.
 *
 * El dueño ve el suyo. El admin de Piki ve el de cualquiera: es quien da de
 * alta los comercios y les carga la carta a los que recién arrancan —de 25
 * activos, 12 no podían vender por falta de productos o de Mercado Pago—, y
 * hasta ahora tenía que pedirle al comercio que hiciera cada cambio desde su
 * propio teléfono. No es un permiso nuevo: por RLS el admin ya podía escribir
 * productos, horarios y datos del comercio; lo único que faltaba era la puerta.
 */
export async function getMyBusinessBySlug(
  slug: string,
  // La ubicación sale de una RPC aparte, o sea un viaje MÁS a la base. La
  // usa una sola pantalla (Configuración, para el mapa) pero se pedía en las
  // 17 que llaman a esta función. Con el egress al límite, un viaje de más por
  // carga de pantalla no es gratis.
  { withLocation = false }: { withLocation?: boolean } = {},
) {
  const { user, role } = await getCurrentUserWithRole();
  if (!user) return null;
  const supabase = await createClient();
  const q = supabase
    .from("businesses")
    .select(
      `id, slug, name, description, cover_url, phone, street, number, neighborhood, city,
       status, is_open_now, accepts_scheduled, solo_encargo, entrega_desde, accepts_cash, commission_rate,
       commission_rate_bonus, commission_rate_bonus_until, settles_via_platform,
       min_order_amount, avg_prep_time_minutes, rating_avg, rating_count,
       delivery_radius_km, return_policy,
       category:categories ( slug, name ),
       city_ref:cities ( slug, name, launch_commission_rate, launch_commission_days, launch_commission_until )`,
    )
    .eq("slug", slug);
  const { data, error } = await q.maybeSingle();
  if (error) throw error;
  if (!data) return null;

  // La puerta del panel.
  //
  // OJO: acá NO alcanza con que la consulta de arriba haya devuelto algo. La
  // política de businesses deja leer CUALQUIER comercio activo —la necesita el
  // catálogo público— así que sin este chequeo cualquiera con sesión abriría
  // /admin/<slug> de un local ajeno. Antes lo tapaba el .eq("owner_id"), que
  // hubo que sacar para que entren los empleados.
  //
  // puede_operar_comercio() devuelve true para el dueño, para el equipo y para
  // el admin de Piki. Adentro del panel, lo que cada uno puede hacer lo sigue
  // decidiendo la RLS de cada tabla.
  if (role !== "admin") {
    const { data: puede } = await supabase.rpc("puede_operar_comercio", {
      p_business_id: data.id,
    });
    if (puede !== true) return null;
  }
  const coords = withLocation
    ? ((
        await supabase.rpc("get_business_location", { p_business_id: data.id })
      ).data as { lat?: number; lng?: number } | null)
    : null;
  return {
    ...data,
    // Las columnas de la promo de lanzamiento son más nuevas que los tipos
    // generados de Supabase, así que el embed de cities sale como error de
    // tipo. Se declara la forma acá, una sola vez, en vez de en cada pantalla
    // del panel que la consume.
    city_ref: data.city_ref as unknown as {
      slug: string;
      name: string;
      launch_commission_rate: number | null;
      launch_commission_days: number;
      launch_commission_until: string | null;
    } | null,
    lat: coords?.lat ?? null,
    lng: coords?.lng ?? null,
  };
}

import type { Database } from "@/lib/supabase/types";
type OrderStatus = Database["public"]["Enums"]["order_status"];

const ACTIVE_STATUSES: OrderStatus[] = [
  "pending_business",
  "preparing",
  "ready_for_pickup",
  "awaiting_rider",
  "picked_up",
  "in_transit",
];

// Bucket priority used to sort the active-orders list. Lower number =
// more urgent / surfaces first. Inside each bucket we tie-break by the
// most relevant timestamp (see `bucketTieBreaker`).
const URGENCY_BUCKET: Record<string, number> = {
  pending_business: 0,
  preparing: 1,
  ready_for_pickup: 2,
  awaiting_rider: 3,
  picked_up: 4,
  in_transit: 4,
};

type OrderForSort = {
  status: string;
  created_at: string;
  accepted_at: string | null;
  ready_at: string | null;
};

function bucketTieBreaker(o: OrderForSort): number {
  // For pending_business we want OLDEST first (most urgent → closest to
  // auto-cancel). For everything else newest-first feels natural.
  switch (o.status) {
    case "pending_business":
      return new Date(o.created_at).getTime();
    case "preparing":
      return -new Date(o.accepted_at ?? o.created_at).getTime();
    case "ready_for_pickup":
      return -new Date(o.ready_at ?? o.created_at).getTime();
    default:
      return -new Date(o.created_at).getTime();
  }
}

export async function getBusinessOrders(
  businessId: string,
  scope: "active" | "all" = "active",
) {
  const supabase = getAdminClient();
  let q = supabase
    .from("orders")
    .select(
      `id, order_number, status, payment_method, payment_status,
       subtotal, delivery_fee, total, distance_km, created_at,
       accepted_at, ready_at, delivered_at, cancelled_at,
       is_scheduled, scheduled_for, rider_id,
       external_delivery, external_delivery_by,
       customer_notes, cash_change_for, delivery_address_snapshot,
       customer:profiles!orders_customer_id_fkey ( full_name, phone ),
       items:order_items ( id, product_name, quantity, unit_price:base_unit_price, subtotal:base_subtotal, selected_options )`,
    )
    .eq("business_id", businessId)
    .order("created_at", { ascending: false });
  if (scope === "active") q = q.in("status", ACTIVE_STATUSES);
  // Sin tope, en scope "all" un comercio con historial de meses descarga
  // todo. Para activos no hace falta cap (la urgencia ya los acota).
  if (scope !== "active") q = q.limit(100);
  const { data, error } = await q;
  if (error) throw error;
  const rows = data ?? [];
  if (scope !== "active") return rows;

  // Active scope: re-sort by urgency bucket so the comercio sees what
  // needs action first. SQL-side ordering would need a CASE on status,
  // which is harder to keep in sync with the UI buckets.
  return [...rows].sort((a, b) => {
    const ba = URGENCY_BUCKET[a.status] ?? 9;
    const bb = URGENCY_BUCKET[b.status] ?? 9;
    if (ba !== bb) return ba - bb;
    return bucketTieBreaker(a) - bucketTieBreaker(b);
  });
}

// Tamaño de página para la vista de historial del comercio.
export const ORDERS_PAGE_SIZE = 25;

/**
 * Versión paginada de la lista de pedidos — solo para la vista "Todos".
 * Usa `.range()` + `count: "exact"` para que el caller pueda renderizar
 * la navegación sin una segunda query de conteo.
 */
// Historial paginado del comercio. Excluye `pending_payment`: son checkouts de
// Mercado Pago que el cliente abrió y nunca terminó de pagar, así que todavía no
// son un pedido. El tablero de activos ya los dejaba afuera (no están en
// ACTIVE_STATUSES), pero esta lista los mostraba igual y el comercio veía un
// pedido que no puede aceptar — el botón no aparece hasta `pending_business`.
//
// El cron los cancela recién a los ~45 min, así que quedaban toda la noche a la
// vista mezclados con los reales. Pasó en La reina el 01/08: el #91 (sin pagar,
// 19:34) siguió en pantalla hasta las 20:20 y se solapó con el #92 (19:59, el
// bueno); el dueño avisó que "no podía aceptar el pedido".
//
// Los `cancelled` sí se siguen mostrando: eso es historial real.
export async function getBusinessOrdersPaged(
  businessId: string,
  page: number,
) {
  const supabase = getAdminClient();
  const from = page * ORDERS_PAGE_SIZE;
  const to = from + ORDERS_PAGE_SIZE - 1;
  const { data, error, count } = await supabase
    .from("orders")
    .select(
      `id, order_number, status, payment_method, payment_status,
       subtotal, delivery_fee, total, distance_km, created_at,
       accepted_at, ready_at, delivered_at, cancelled_at,
       is_scheduled, scheduled_for, rider_id,
       external_delivery, external_delivery_by,
       customer_notes, cash_change_for, delivery_address_snapshot,
       customer:profiles!orders_customer_id_fkey ( full_name, phone ),
       items:order_items ( id, product_name, quantity, unit_price:base_unit_price, subtotal:base_subtotal, selected_options )`,
      { count: "exact" },
    )
    .eq("business_id", businessId)
    .neq("status", "pending_payment")
    .order("created_at", { ascending: false })
    .range(from, to);
  if (error) throw error;
  return { orders: data ?? [], total: count ?? 0 };
}

export async function getBusinessOrderById(
  businessId: string,
  orderId: string,
) {
  const supabase = getAdminClient();
  const { data, error } = await supabase
    .from("orders")
    .select(
      `id, order_number, status, payment_method, payment_status,
       subtotal, base_subtotal, markup_amount, delivery_fee, rider_payout_delivery_fee, cash_service_fee,
       total, business_payout, distance_km, created_at, pending_business_at,
       accepted_at, ready_at, delivered_at, cancelled_at,
       is_scheduled, scheduled_for, rider_id, discount, commission_debtor,
       commission_amount,
       external_delivery, external_delivery_by, external_delivery_name,
       external_delivery_phone, external_delivery_cost,
       customer_notes, customer_phone, cash_change_for, rejection_reason,
       rejected_by, rejected_by_name,
       delivery_address_snapshot,
       customer:profiles!orders_customer_id_fkey ( full_name, phone ),
       rider:riders ( id, vehicle_type, vehicle_plate, user:profiles!riders_user_id_fkey ( full_name, phone ) ),
       items:order_items ( id, product_name, quantity, unit_price:base_unit_price, subtotal:base_subtotal, product_image_url, selected_options )`,
    )
    .eq("business_id", businessId)
    .eq("id", orderId)
    .maybeSingle();
  if (error) throw error;
  return data;
}

export type BusinessEarningOrder = {
  id: string;
  order_number: number;
  delivered_at: string | null;
  subtotal: number;
  total: number;
  commission_amount: number;
  business_payout: number;
  /**
   * Lo que el cliente pagó de verdad.
   *
   * NO es `total`: en los pedidos de Mercado Pago, orders.total no incluye el
   * cargo de servicio del 5% (en efectivo sí). Mostrar `total` crudo hacía que
   * el mismo pedido apareciera con dos montos distintos en dos pantallas del
   * panel, y que dos pedidos iguales se vieran distinto según cómo se pagaron.
   */
  charged: number;
  /**
   * Todo lo que separa lo que pagó el cliente de lo que cobra el comercio,
   * fuera de la comisión: envío + cargo de servicio − el descuento que puso
   * Piki.
   *
   * El descuento RESTA porque cuando el cupón lo pone Piki, el cliente pagó de
   * menos pero al comercio se le paga igual: esa diferencia la absorbe la
   * plataforma. Sin ese término la fila no cerraba justo en los pedidos con
   * cupón (verificado: 7 de 8 filas cerraban, la del cupón se iba por $4.230).
   * Con un cupón del comercio no resta, porque ahí el descuento ya salió de su
   * propio pago.
   *
   * Puede dar NEGATIVO si el cupón de Piki supera envío + servicio: ahí la
   * plataforma puso plata de su bolsillo y la celda lo muestra sumando.
   */
  otros: number;
};

export type BusinessEarnings = {
  today: { subtotal: number; payout: number; orders: number };
  week: { subtotal: number; payout: number; orders: number };
  range: {
    subtotal: number;
    commission: number;
    payout: number;
    orders: number;
    // Cuántas personas distintas le compraron y cuánto gastó cada una en
    // promedio. Son los dos números que el comercio no puede sacar mirando la
    // lista de pedidos, y los únicos que le dicen si está creciendo o
    // repitiendo los mismos clientes.
    customers: number;
    avgTicket: number;
  };
  byDay: {
    date: string;
    subtotal: number;
    payout: number;
    orders: number;
  }[];
  recent: BusinessEarningOrder[];
  pendingPayout: number;
};

export async function getBusinessEarnings(
  businessId: string,
): Promise<BusinessEarnings> {
  const supabase = getAdminClient();

  // Calculamos fechas en zona horaria de Argentina (UTC-3, sin DST)
  const nowDateAR = new Date().toLocaleDateString("en-CA", {
    timeZone: "America/Argentina/Buenos_Aires",
  });
  const todayAR = new Date(`${nowDateAR}T00:00:00-03:00`);

  // "Hace 30 días" desde medianoche argentina
  const since = new Date(todayAR);
  since.setDate(since.getDate() - 30);

  const { data, error } = await supabase
    .from("orders")
    .select(
      `id, order_number, delivered_at, subtotal, base_subtotal, markup_amount, total,
       commission_amount, business_payout, customer_id, payment_method,
       delivery_fee, cash_service_fee, discount, discount_by_business`,
    )
    .eq("business_id", businessId)
    .eq("status", "delivered")
    .gte("delivered_at", since.toISOString())
    .order("delivered_at", { ascending: false });
  if (error) throw error;
  const rows = data ?? [];

  // Puntos de corte en UTC (ya ajustados a medianoche Argentina)
  const startOfToday = todayAR;
  const startOfWeek = new Date(todayAR);
  const dow = (startOfWeek.getDay() + 6) % 7; // lunes=0
  startOfWeek.setDate(startOfWeek.getDate() - dow);
  const start14 = new Date(todayAR);
  start14.setDate(start14.getDate() - 13);

  let todaySubtotal = 0;
  let todayPayout = 0;
  let todayOrders = 0;
  let weekSubtotal = 0;
  let weekPayout = 0;
  let weekOrders = 0;
  let rangeSubtotal = 0;
  let rangeCommission = 0;
  let rangePayout = 0;

  const byDayMap = new Map<
    string,
    { subtotal: number; payout: number; orders: number }
  >();
  const clientes = new Set<string>();

  for (const o of rows) {
    // Lo vendido a precio del comercio (base_subtotal), no lo que pagó el
    // cliente por los ítems. Para los comercios de siempre es lo mismo.
    const sub = Number(o.base_subtotal ?? o.subtotal ?? 0);
    const comm = Number(o.commission_amount ?? 0);
    const payout = Number(o.business_payout ?? 0);
    if (o.customer_id) clientes.add(o.customer_id);
    rangeSubtotal += sub;
    rangeCommission += comm;
    rangePayout += payout;
    if (!o.delivered_at) continue;
    const d = new Date(o.delivered_at);
    if (d >= startOfToday) {
      todaySubtotal += sub;
      todayPayout += payout;
      todayOrders += 1;
    }
    if (d >= startOfWeek) {
      weekSubtotal += sub;
      weekPayout += payout;
      weekOrders += 1;
    }
    if (d >= start14) {
      const key = d.toISOString().slice(0, 10);
      const cur = byDayMap.get(key) ?? {
        subtotal: 0,
        payout: 0,
        orders: 0,
      };
      cur.subtotal += sub;
      cur.payout += payout;
      cur.orders += 1;
      byDayMap.set(key, cur);
    }
  }

  const byDay = Array.from(byDayMap.entries())
    .map(([date, v]) => ({ date, ...v }))
    .sort((a, b) => (a.date < b.date ? 1 : -1));

  const recent: BusinessEarningOrder[] = rows.slice(0, 30).map((o) => ({
    id: o.id,
    order_number: o.order_number,
    delivered_at: o.delivered_at,
    subtotal: Number(o.base_subtotal ?? o.subtotal ?? 0),
    total: Number(o.total ?? 0),
    commission_amount: Number(o.commission_amount ?? 0),
    business_payout: Number(o.business_payout ?? 0),
    // La misma cuenta que ya usan las otras tres pantallas que muestran un
    // total. utils.ts lo advierte en un comentario desde que existe.
    charged: orderTotalCharged(o),
    // Todo lo que el cliente pagó y no es del comercio: envío, cargo de
    // servicio y, en los comercios con recargo, ese recargo. Sumarlo acá es lo
    // que hace que la fila cierre (cobrado − otros − comisión = te queda) sin
    // mostrar el recargo como un renglón aparte.
    otros:
      Number(o.delivery_fee ?? 0) +
      Number(o.markup_amount ?? 0) +
      (o.payment_method === "cash"
        ? Number(o.cash_service_fee ?? 0)
        : mpServiceFee(Number(o.subtotal ?? 0))) -
      (o.discount_by_business ? 0 : Number(o.discount ?? 0)),
  }));

  return {
    today: {
      subtotal: todaySubtotal,
      payout: todayPayout,
      orders: todayOrders,
    },
    week: {
      subtotal: weekSubtotal,
      payout: weekPayout,
      orders: weekOrders,
    },
    range: {
      subtotal: rangeSubtotal,
      commission: rangeCommission,
      payout: rangePayout,
      orders: rows.length,
      customers: clientes.size,
      // Sobre el subtotal, no sobre el total: el envío no es venta del
      // comercio, y meterlo adentro le infla el ticket con plata que nunca
      // vio.
      avgTicket: rows.length > 0 ? Math.round(rangeSubtotal / rows.length) : 0,
    },
    byDay,
    recent,
    pendingPayout: weekPayout,
  };
}

export type TopProduct = {
  name: string;
  units: number;
  revenue: number;
};

/**
 * Lo que más vende el comercio en los últimos `days` días.
 *
 * La suma la hace la base (business_top_products): devuelve 20 filas en vez
 * de todos los ítems del mes, que es lo que importa con el egress de Supabase
 * casi al tope.
 *
 * La función está revocada para anon y authenticated, así que va con la
 * service role. Quien llama ya comprobó con getMyBusinessBySlug que el
 * comercio es de esta persona.
 *
 * Ante cualquier error devuelve lista vacía: esto es una sección más de
 * Ingresos, y que falle el ranking no puede tumbar la pantalla donde el
 * comercio va a ver cuánto cobra.
 */
export async function getBusinessTopProducts(
  businessId: string,
  days = 30,
): Promise<TopProduct[]> {
  try {
    const supabase = getAdminClient();
    const { data, error } = await supabase.rpc(
      "business_top_products" as never,
      { p_business_id: businessId, p_days: days } as never,
    );
    if (error) throw error;
    const rows = (data ?? []) as unknown as {
      product_name: string;
      units: number | string;
      revenue: number | string;
    }[];
    return rows.map((r) => ({
      name: r.product_name,
      units: Number(r.units ?? 0),
      revenue: Number(r.revenue ?? 0),
    }));
  } catch (err) {
    console.error("[ingresos] no se pudo leer el ranking de productos:", err);
    return [];
  }
}

// Oberá siempre es UTC-3 (Argentina no usa horario de verano)
function startOfTodayAR(): string {
  const dateAR = new Date().toLocaleDateString("en-CA", {
    timeZone: "America/Argentina/Buenos_Aires",
  });
  // ISO 8601 con offset: PostgreSQL interpreta la timezone correctamente
  return `${dateAR}T00:00:00-03:00`;
}

export async function getBusinessTodayStats(businessId: string) {
  const supabase = getAdminClient();
  const { data, error } = await supabase
    .from("orders")
    .select("status, total, business_payout")
    .eq("business_id", businessId)
    .gte("created_at", startOfTodayAR());
  if (error) throw error;
  const orders = data ?? [];
  const delivered = orders.filter((o) => o.status === "delivered");
  return {
    totalOrders: orders.length,
    deliveredCount: delivered.length,
    payoutToday: delivered.reduce(
      (acc, o) => acc + Number(o.business_payout ?? 0),
      0,
    ),
    pendingCount: orders.filter((o) =>
      ["pending_business"].includes(o.status as string),
    ).length,
    activeCount: orders.filter((o) =>
      [
        "pending_business",
        "preparing",
        "ready_for_pickup",
        "awaiting_rider",
        "picked_up",
        "in_transit",
      ].includes(o.status as string),
    ).length,
  };
}

// Saldo del comercio con Piki: la comisión de sus pedidos en efectivo, que
// cobra entera en la puerta y después nos debe. Se salda sola descontándose
// del marketplace_fee de los siguientes pedidos con Mercado Pago; los
// depósitos manuales son la vía de escape (y la única para los comercios
// settles_via_platform, donde no hay fee que inflar).
// Reglas de plata que valen para todos y viven en platform_settings. Existe
// porque las pantallas de ayuda las tenían escritas a mano y se
// desactualizaron: el 01/08 el radio del envío pasó de 1 km a 3 km y la guía
// del comercio siguió diciendo 1 km. Un número que se explica mal es peor que
// no explicarlo, así que ahora sale del mismo lugar que lo cobra.
export type PlatformRules = {
  deliveryBase: number;
  /**
   * Piso: ningún envío sale menos que esto, aunque la tarifa dé menos. 0 = sin
   * piso. Es lo que hay que anunciar como "arranca en", no `deliveryBase`,
   * porque con base 3.000 y piso 3.500 nadie paga nunca 3.000.
   */
  deliveryMin: number;
  deliveryBaseRadiusKm: number;
  deliveryPerKm: number;
  // Cada cuánto sube el envío pasado el radio incluido (0.1 = cada 100 m).
  deliveryStepKm: number;
  // Lo que cuesta cada escalón, ya calculado: es lo que se dice en las guías.
  deliveryPerStep: number;
  // Desde dónde empieza el tramo lejano y cuánto sale su escalón. null = no
  // hay tramo lejano configurado y el envío sube parejo hasta donde llegue.
  deliveryFarThresholdKm: number | null;
  deliveryPerStepFar: number | null;
  debtThreshold: number;
};

/**
 * Lo que paga alguien a `km` de distancia, con las reglas de hoy.
 *
 * Existe porque las tres guías que muestran ejemplos de tarifa —la del
 * comercio, la del rider y la de "sumate como rider"— los calculaban a mano
 * con `base + km × perKm`. Esa cuenta ignora el escalonado, el tramo lejano,
 * el redondeo a 50 y ahora también el piso: cuatro formas de anunciar un
 * precio que después no es el que se cobra.
 */
export function tarifaDeEnvio(rules: PlatformRules, km: number): number {
  return calculateDeliveryFee({
    distanceKm: km,
    baseFee: rules.deliveryBase,
    perKm: rules.deliveryPerKm,
    baseRadiusKm: rules.deliveryBaseRadiusKm,
    stepKm: rules.deliveryStepKm,
    farThresholdKm: rules.deliveryFarThresholdKm ?? undefined,
    // deliveryPerStepFar viene ya multiplicado por el escalón; acá hace falta
    // la tarifa por km, que es de donde salió.
    perKmFar:
      rules.deliveryPerStepFar !== null
        ? rules.deliveryPerStepFar / rules.deliveryStepKm
        : undefined,
    minFee: rules.deliveryMin,
  });
}

export async function getPlatformRules(): Promise<PlatformRules> {
  const supabase = getAdminClient();
  const { data } = await supabase
    .from("platform_settings")
    .select("key, value")
    .in("key", [
      "delivery_fee_base",
      "delivery_fee_base_radius_km",
      "delivery_fee_per_km",
      "delivery_fee_step_km",
      "delivery_fee_far_threshold_km",
      "delivery_fee_per_km_far",
      "delivery_fee_min",
      "business_debt_block_threshold",
    ]);
  const get = (key: string, fallback: number) => {
    const raw = data?.find((r) => r.key === key)?.value;
    const n = Number(raw);
    return Number.isFinite(n) ? n : fallback;
  };
  // Los fallbacks son los mismos defaults que usa calc_delivery_fee en la base.
  const perKm = get("delivery_fee_per_km", 500);
  const stepKm = get("delivery_fee_step_km", 1);
  // El tramo lejano es opcional: sin la clave cargada no hay nada que explicar
  // y las guías no tienen que inventar un umbral que la base no aplica.
  const farThreshold = Number(
    data?.find((r) => r.key === "delivery_fee_far_threshold_km")?.value,
  );
  const hasFar = Number.isFinite(farThreshold);
  const perKmFar = get("delivery_fee_per_km_far", perKm);
  return {
    // El piso va APARTE de la base y sin mezclarse con ella: la base es la que
    // entra en la fórmula (base + km × tarifa) y pisarla con el mínimo daba
    // precios inflados en los ejemplos de las guías. Para saber lo que paga
    // alguien de verdad está calculateDeliveryFee, que aplica los dos.
    deliveryMin: get("delivery_fee_min", 0),
    deliveryBase: get("delivery_fee_base", 3000),
    deliveryBaseRadiusKm: get("delivery_fee_base_radius_km", 1),
    deliveryPerKm: perKm,
    deliveryStepKm: stepKm,
    deliveryPerStep: perKm * stepKm,
    deliveryFarThresholdKm: hasFar ? farThreshold : null,
    deliveryPerStepFar: hasFar ? perKmFar * stepKm : null,
    debtThreshold: get("business_debt_block_threshold", 25000),
  };
}

// "cada 100 m" / "cada 500 m" / "por kilómetro", según el escalón configurado.
// Decirlo en metros es lo que entiende quien lee, y evita que la guía hable de
// kilómetros cuando el envío sube de a cien metros.
export function stepLabel(stepKm: number): string {
  if (stepKm >= 1) {
    return stepKm === 1 ? "kilómetro" : `${stepKm} km`;
  }
  return `${Math.round(stepKm * 1000)} m`;
}

export type BusinessBalance = {
  commissionOwed: number;
  recoveredViaMp: number;
  deposited: number;
  balance: number;
  threshold: number;
  isBlocked: boolean;
  settlesViaPlatform: boolean;
  /**
   * Si el comercio tiene por dónde cobrar online.
   *
   * Importa para la deuda de efectivo: se salda descontándola del próximo
   * pedido con Mercado Pago. Un comercio SIN MP conectado nunca va a tener uno,
   * así que decirle "se descuenta sola" es mandarlo a esperar algo que no
   * puede pasar — y la deuda lo termina bloqueando.
   */
  canCollectMp: boolean;
  deposits: {
    id: string;
    amount: number;
    paid_at: string;
    reference: string | null;
  }[];
  // Últimos pedidos MP donde ya se descontó deuda, para que el comercio pueda
  // atar el número de su saldo a pedidos concretos.
  recoveries: {
    id: string;
    order_number: number;
    amount: number;
    paid_at: string | null;
  }[];
};

export async function getBusinessBalance(
  businessId: string,
): Promise<BusinessBalance> {
  const supabase = getAdminClient();
  const [balanceRes, depositsRes, thresholdRes, recoveriesRes, bizRes] =
    await Promise.all([
      supabase
        .from("business_balances")
        .select("commission_owed, recovered_via_mp, deposited, balance")
        .eq("business_id", businessId)
        .maybeSingle(),
      supabase
        .from("business_deposits")
        .select("id, amount, paid_at, reference")
        .eq("business_id", businessId)
        .order("paid_at", { ascending: false })
        .limit(20),
      supabase
        .from("platform_settings")
        .select("value")
        .eq("key", "business_debt_block_threshold")
        .maybeSingle(),
      supabase
        .from("orders")
        .select("id, order_number, commission_debt_recovered, delivered_at, created_at")
        .eq("business_id", businessId)
        .eq("payment_method", "mercadopago")
        .eq("payment_status", "paid")
        .gt("commission_debt_recovered", 0)
        .order("created_at", { ascending: false })
        .limit(10),
      supabase
        .from("businesses")
        .select("settles_via_platform, mp_user_id")
        .eq("id", businessId)
        .maybeSingle(),
    ]);

  const balance = Number(balanceRes.data?.balance ?? 0);
  const threshold = Number(thresholdRes.data?.value ?? 25000);

  return {
    commissionOwed: Number(balanceRes.data?.commission_owed ?? 0),
    recoveredViaMp: Number(balanceRes.data?.recovered_via_mp ?? 0),
    deposited: Number(balanceRes.data?.deposited ?? 0),
    balance,
    threshold,
    isBlocked: balance > threshold,
    settlesViaPlatform: Boolean(bizRes.data?.settles_via_platform),
    canCollectMp:
      bizRes.data?.mp_user_id != null ||
      Boolean(bizRes.data?.settles_via_platform),
    deposits: (depositsRes.data ?? []).map((d) => ({
      id: d.id,
      amount: Number(d.amount),
      paid_at: d.paid_at,
      reference: d.reference,
    })),
    recoveries: (recoveriesRes.data ?? []).map((o) => ({
      id: o.id,
      order_number: o.order_number,
      amount: Number(o.commission_debt_recovered ?? 0),
      paid_at: o.delivered_at ?? o.created_at,
    })),
  };
}
