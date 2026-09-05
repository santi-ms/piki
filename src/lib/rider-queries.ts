import "server-only";
import { createClient } from "@/lib/supabase/server";
import { getCurrentUser } from "@/lib/supabase/auth";
import { limiteReclamable } from "@/lib/orders/scheduled";

export async function getMyRider() {
  const user = await getCurrentUser();
  if (!user) return null;
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("riders")
    .select(
      "id, dni, vehicle_type, vehicle_plate, status, availability, total_deliveries, rating_avg, rating_count, city_id, payout_alias, payout_cbu, payout_holder, fleet_id, suspended_reason, reactivation_requested_at",
    )
    .eq("user_id", user.id)
    .maybeSingle();
  if (error) throw error;
  return data;
}

export async function getAvailablePickups(cityId?: string | null) {
  const supabase = await createClient();
  // Un programado recién se puede tomar cuando faltan VENTANA_PROGRAMADO_MIN
  // minutos para su horario: si no, un rider agarraría un pedido de mañana
  // apenas el comercio lo acepta, o iría al local dos horas antes de que
  // empiecen a cocinar. Misma ventana que aplica rider_claim_order.
  const claimableFrom = limiteReclamable().toISOString();
  let query = supabase
    .from("orders")
    .select(
      `id, order_number, status, total, distance_km, delivery_fee:rider_payout_delivery_fee,
       cash_service_fee, payment_method,
       created_at, ready_at, is_scheduled, scheduled_for, delivery_address_snapshot,
       business:businesses!inner ( name, slug, street, number, city, phone, city_id )`,
    )
    // 'preparing' is now claimable too — the rider goes to the comercio
    // while the food is being made (parallel flow).
    .in("status", ["preparing", "ready_for_pickup", "awaiting_rider"])
    .is("rider_id", null)
    // Los pedidos que el comercio despachó con su propio repartidor salen del
    // pool. La RLS de orders ya los oculta; esto lo hace explícito acá para que
    // la query diga lo mismo que rider_claim_order.
    .eq("external_delivery", false)
    .or(`is_scheduled.eq.false,scheduled_for.lte.${claimableFrom}`)
    .order("created_at", { ascending: true });

  // Si el rider tiene ciudad asignada, solo mostramos pedidos de comercios
  // de esa misma ciudad (coincide con la validación de rider_claim_order).
  if (cityId) query = query.eq("business.city_id", cityId);

  const { data, error } = await query;
  if (error) throw error;
  return data ?? [];
}

export async function getMyActiveDeliveries(riderId: string) {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("orders")
    .select(
      `id, order_number, status, total, distance_km, delivery_fee, rider_payout_delivery_fee,
       cash_service_fee, payment_method, picked_up_at, created_at,
       business:businesses ( name, slug, street, number )`,
    )
    .eq("rider_id", riderId)
    // Include claimed-but-not-yet-picked-up orders so the rider sees
    // their active assignments while the food is still being prepared.
    .in("status", [
      "preparing",
      "ready_for_pickup",
      "awaiting_rider",
      "picked_up",
      "in_transit",
    ])
    .order("created_at", { ascending: false });
  if (error) throw error;
  return data ?? [];
}

export type RiderDelivery = {
  id: string;
  order_number: number;
  delivered_at: string | null;
  delivery_fee: number;
  distance_km: number | null;
  business_name: string | null;
};

export type RiderEarnings = {
  today: number;
  week: number;
  total: number;
  deliveriesToday: number;
  deliveriesWeek: number;
  deliveriesTotal: number;
  byDay: { date: string; total: number; count: number }[];
  recent: RiderDelivery[];
};

export async function getMyRiderEarnings(
  riderId: string,
): Promise<RiderEarnings> {
  const supabase = await createClient();
  const since = new Date();
  since.setDate(since.getDate() - 30);
  since.setHours(0, 0, 0, 0);
  const { data, error } = await supabase
    .from("orders")
    .select(
      `id, order_number, delivery_fee:rider_payout_delivery_fee, cash_service_fee, distance_km, delivered_at,
       business:businesses ( name )`,
    )
    .eq("rider_id", riderId)
    .eq("status", "delivered")
    .gte("delivered_at", since.toISOString())
    .order("delivered_at", { ascending: false })
    .limit(30);
  if (error) throw error;

  const rows = data ?? [];

  const now = new Date();
  const startOfToday = new Date(now);
  startOfToday.setHours(0, 0, 0, 0);
  const startOfWeek = new Date(startOfToday);
  // Week starts Monday (ARG convention)
  const dow = (startOfWeek.getDay() + 6) % 7;
  startOfWeek.setDate(startOfWeek.getDate() - dow);

  let today = 0;
  let week = 0;
  let total = 0;
  let deliveriesToday = 0;
  let deliveriesWeek = 0;
  const byDayMap = new Map<string, { total: number; count: number }>();

  for (const o of rows) {
    // Sólo el envío: el cargo de servicio pasó a ser de Piki en los dos
    // métodos de pago (antes, en efectivo, compensaba al rider por el viaje
    // de volver a dejar la plata al comercio).
    const fee = Number(o.delivery_fee ?? 0);
    total += fee;
    if (!o.delivered_at) continue;
    const d = new Date(o.delivered_at);
    if (d >= startOfToday) {
      today += fee;
      deliveriesToday += 1;
    }
    if (d >= startOfWeek) {
      week += fee;
      deliveriesWeek += 1;
    }
    const key = d.toISOString().slice(0, 10);
    const cur = byDayMap.get(key) ?? { total: 0, count: 0 };
    cur.total += fee;
    cur.count += 1;
    byDayMap.set(key, cur);
  }

  const byDay = Array.from(byDayMap.entries())
    .map(([date, v]) => ({ date, total: v.total, count: v.count }))
    .sort((a, b) => (a.date < b.date ? 1 : -1));

  const recent: RiderDelivery[] = rows.map((o) => {
    const biz = Array.isArray(o.business) ? o.business[0] : o.business;
    return {
      id: o.id,
      order_number: o.order_number,
      delivered_at: o.delivered_at,
      delivery_fee: Number(o.delivery_fee ?? 0),
      distance_km: o.distance_km !== null ? Number(o.distance_km) : null,
      business_name: biz?.name ?? null,
    };
  });

  return {
    today,
    week,
    total,
    deliveriesToday,
    deliveriesWeek,
    deliveriesTotal: rows.length,
    byDay,
    recent,
  };
}

export async function getMyRiderBalance(riderId: string) {
  const supabase = await createClient();
  const [balanceRes, depositsRes, thresholdRes] = await Promise.all([
    supabase
      .from("rider_balances")
      .select("commission_owed, deposited, balance")
      .eq("rider_id", riderId)
      .maybeSingle(),
    supabase
      .from("rider_deposits")
      .select("id, amount, paid_at, reference, notes")
      .eq("rider_id", riderId)
      .order("paid_at", { ascending: false })
      .limit(20),
    supabase
      .from("platform_settings")
      .select("value")
      .eq("key", "rider_debt_block_threshold")
      .maybeSingle(),
  ]);

  return {
    commissionOwed: Number(balanceRes.data?.commission_owed ?? 0),
    deposited: Number(balanceRes.data?.deposited ?? 0),
    balance: Number(balanceRes.data?.balance ?? 0),
    threshold: Number(thresholdRes.data?.value ?? 10000),
    deposits: (depositsRes.data ?? []).map((d) => ({
      id: d.id,
      amount: Number(d.amount),
      paid_at: d.paid_at,
      reference: d.reference,
      notes: d.notes,
    })),
  };
}

// Lo que Piki le debe al rider: los envíos de sus pedidos con Mercado Pago,
// que el cliente pagó online y cobró Piki, menos lo ya transferido. En
// efectivo no entra nada — ahí el rider se descuenta el envío en el momento.
export type RiderPayoutBalance = {
  earned: number;
  paid: number;
  balance: number;
  payouts: { id: string; amount: number; paid_at: string; reference: string | null }[];
};

export async function getMyRiderPayoutBalance(
  riderId: string,
): Promise<RiderPayoutBalance> {
  const supabase = await createClient();
  const [balanceRes, payoutsRes] = await Promise.all([
    supabase
      .from("rider_payout_balances")
      .select("earned, paid, balance")
      .eq("rider_id", riderId)
      .maybeSingle(),
    supabase
      .from("rider_payouts")
      .select("id, amount, paid_at, reference")
      .eq("rider_id", riderId)
      .order("paid_at", { ascending: false })
      .limit(20),
  ]);

  return {
    earned: Number(balanceRes.data?.earned ?? 0),
    paid: Number(balanceRes.data?.paid ?? 0),
    balance: Number(balanceRes.data?.balance ?? 0),
    payouts: (payoutsRes.data ?? []).map((p) => ({
      id: p.id,
      amount: Number(p.amount),
      paid_at: p.paid_at,
      reference: p.reference,
    })),
  };
}

export async function getRiderOrder(orderId: string) {
  const user = await getCurrentUser();
  if (!user) return null;
  const supabase = await createClient();
  // RLS already restricts rider_select to (my orders) or (unclaimed
  // claimable orders), but explicitly null-checking here means a
  // tampered URL to someone else's claimed order resolves to notFound
  // instead of returning a partial row from the relaxed RLS rule.
  const { data, error } = await supabase
    .from("orders")
    .select(
      `id, order_number, status, total, delivery_fee, rider_payout_delivery_fee, cash_service_fee,
       business_payout, subtotal, commission_debtor, discount, distance_km,
       payment_method, payment_status, customer_notes, customer_phone, cash_change_for,
       created_at, ready_at, picked_up_at, delivered_at,
       rider_arrived_at_business_at,
       delivery_address_snapshot, rider_id,
       customer:profiles!orders_customer_id_fkey ( full_name, phone ),
       business:businesses ( name, slug, street, number, phone, city ),
       items:order_items ( id, product_name, quantity, selected_options )`,
    )
    .eq("id", orderId)
    .maybeSingle();
  if (error) throw error;
  if (!data) return null;
  // If the order is claimed and not by me, hide it.
  const myRiderId = (
    await supabase
      .from("riders")
      .select("id")
      .eq("user_id", user.id)
      .maybeSingle()
  ).data?.id;
  if (data.rider_id && data.rider_id !== myRiderId) return null;
  return data;
}

// La rendición del cadete con su empresa de mandados (fleets, migración 130):
// cuánto hizo este mes y qué parte es de la empresa. Piki no descuenta nada —
// es información para que rindan con los mismos números que ve el dueño en
// /flota. El corte de mes es el calendario argentino, igual que allá.
export async function getMyRendicionFlota(rider: {
  id: string;
  fleet_id: string | null;
}): Promise<{ empresa: string; pct: number; viajes: number; total: number } | null> {
  if (!rider.fleet_id) return null;
  const supabase = await createClient();
  const { data: flota } = await supabase
    .from("fleets")
    .select("name, company_share_pct")
    .eq("id", rider.fleet_id)
    .maybeSingle();
  const pct = Number(flota?.company_share_pct ?? 0);
  // Sin porcentaje no hay nada que rendir: el bloque no se muestra.
  if (!flota || pct <= 0) return null;

  // Primer instante del mes en Argentina (sin horario de verano, -03 fijo).
  const mesAR = new Date()
    .toLocaleDateString("en-CA", { timeZone: "America/Argentina/Buenos_Aires" })
    .slice(0, 7);
  const inicioMes = new Date(`${mesAR}-01T00:00:00-03:00`).toISOString();

  const { data, error } = await supabase
    .from("orders")
    .select("rider_payout_delivery_fee, delivery_fee")
    .eq("rider_id", rider.id)
    .eq("status", "delivered")
    .gte("delivered_at", inicioMes);
  if (error) throw error;
  const filas = data ?? [];
  return {
    empresa: flota.name,
    pct,
    viajes: filas.length,
    total: filas.reduce(
      (s, o) => s + Number(o.rider_payout_delivery_fee ?? o.delivery_fee ?? 0),
      0,
    ),
  };
}
