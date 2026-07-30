import Link from "next/link";
import { getAdminClient } from "@/lib/supabase/admin";
import type { Database } from "@/lib/supabase/types";
import { formatARS } from "@/lib/utils";
import { getAdminCityId, getAdminCityBusinessIds } from "@/lib/admin-city";
import { AdminCityBadge } from "../_components/admin-city-badge";

type OrderStatus = Database["public"]["Enums"]["order_status"];

const ACTIVE_ORDER_STATUSES: OrderStatus[] = [
  "preparing",
  "ready_for_pickup",
  "awaiting_rider",
  "picked_up",
  "in_transit",
];

function startOfTodayAR(): Date {
  const now = new Date();
  // AR is UTC-3 (no DST). Compute "today 00:00" in AR by shifting to UTC.
  const arMs = now.getTime() - 3 * 60 * 60 * 1000;
  const arDay = new Date(arMs);
  arDay.setUTCHours(0, 0, 0, 0);
  // Convert AR midnight back to UTC instant.
  return new Date(arDay.getTime() + 3 * 60 * 60 * 1000);
}

type OrderRow = {
  status: string;
  total: number;
  commission_amount: number;
  business_payout: number;
  distance_km: number | null;
  delivered_at: string | null;
  cancelled_at: string | null;
};

function aggregate(rows: OrderRow[]) {
  let created = 0;
  let delivered = 0;
  let cancelled = 0;
  let gmv = 0;
  let commission = 0;
  let payout = 0;
  let distance = 0;
  for (const r of rows) {
    created++;
    if (r.status === "delivered") {
      delivered++;
      gmv += Number(r.total) || 0;
      commission += Number(r.commission_amount) || 0;
      payout += Number(r.business_payout) || 0;
      distance += Number(r.distance_km) || 0;
    } else if (r.status === "cancelled" || r.status === "rejected_by_business") {
      cancelled++;
    }
  }
  return { created, delivered, cancelled, gmv, commission, payout, distance };
}

export default async function MetricasPage() {
  const admin = getAdminClient();

  const todayStart = startOfTodayAR();
  const weekStart = new Date(todayStart.getTime() - 6 * 24 * 60 * 60 * 1000);

  // Filtro de ciudad global. Los pedidos se filtran por sus comercios; los
  // comercios y riders por city_id. null = todas las ciudades.
  const cityId = await getAdminCityId();
  const cityBizIds = await getAdminCityBusinessIds();

  const orderCols =
    "status, total, commission_amount, business_payout, distance_km, delivered_at, cancelled_at";

  let todayQ = admin.from("orders").select(orderCols).gte("created_at", todayStart.toISOString());
  let weekQ = admin.from("orders").select(orderCols).gte("created_at", weekStart.toISOString());
  let bizActiveQ = admin
    .from("businesses")
    .select("id", { count: "exact", head: true })
    .eq("is_open_now", true)
    .eq("status", "active");
  let ridersOnlineQ = admin
    .from("riders")
    .select("id", { count: "exact", head: true })
    .eq("availability", "online")
    .eq("status", "active");
  let ordersActiveQ = admin
    .from("orders")
    .select("id", { count: "exact", head: true })
    .in("status", ACTIVE_ORDER_STATUSES);

  if (cityBizIds) {
    todayQ = todayQ.in("business_id", cityBizIds);
    weekQ = weekQ.in("business_id", cityBizIds);
    ordersActiveQ = ordersActiveQ.in("business_id", cityBizIds);
  }
  if (cityId) {
    bizActiveQ = bizActiveQ.eq("city_id", cityId);
    ridersOnlineQ = ridersOnlineQ.eq("city_id", cityId);
  }

  const [todayOrders, weekOrders, bizActive, ridersOnline, ordersActive] =
    await Promise.all([todayQ, weekQ, bizActiveQ, ridersOnlineQ, ordersActiveQ]);

  // Mismo motivo que en liquidación: con `?? []`, una consulta caída da todos
  // los tiles en cero, que es indistinguible de un día sin ventas. Acá es peor
  // que en liquidación, porque la única razón para abrir esta pantalla es
  // comparar contra lo normal — y un cero falso parece una caída del negocio.
  const fallas: string[] = [
    ["pedidos de hoy", todayOrders.error],
    ["pedidos de la semana", weekOrders.error],
    ["comercios activos", bizActive.error],
    ["riders online", ridersOnline.error],
    ["pedidos en curso", ordersActive.error],
  ]
    .filter(([, err]) => err)
    .map(([nombre, err]) => `${nombre}: ${(err as { message: string }).message}`);

  if (fallas.length > 0) {
    return (
      <div className="space-y-6">
        <h1 className="text-headline-lg font-bold">Métricas</h1>
        <div className="bg-error-container text-on-error-container rounded-2xl p-5 space-y-2">
          <p className="font-bold">No pudimos cargar las métricas.</p>
          <p className="text-body-sm">
            Los números que falten se verían como cero, o sea como un día sin
            ventas. Recargá antes de sacar conclusiones.
          </p>
          <ul className="text-body-sm list-disc pl-5">
            {fallas.map((f) => (
              <li key={f} className="font-mono">
                {f}
              </li>
            ))}
          </ul>
        </div>
      </div>
    );
  }

  const today = aggregate((todayOrders.data ?? []) as OrderRow[]);
  const week = aggregate((weekOrders.data ?? []) as OrderRow[]);

  return (
    <div className="space-y-10">
      <header className="flex items-baseline justify-between gap-3 flex-wrap">
        <div className="flex items-center gap-3">
          <h1 className="text-headline-lg font-bold">Métricas</h1>
          <AdminCityBadge />
        </div>
        <Link
          href="/admin-piki"
          className="text-body-sm text-on-surface-variant hover:text-on-surface"
        >
          ← Volver
        </Link>
      </header>

      <section>
        <h2 className="text-headline-md font-bold mb-3">Activos ahora</h2>
        <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
          <Stat
            label="Comercios abiertos"
            value={String(bizActive.count ?? 0)}
            accent
          />
          <Stat
            label="Riders online"
            value={String(ridersOnline.count ?? 0)}
            accent
          />
          <Stat
            label="Pedidos en curso"
            value={String(ordersActive.count ?? 0)}
            accent
          />
        </div>
      </section>

      <section>
        <h2 className="text-headline-md font-bold mb-3">Hoy</h2>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          <Stat label="Pedidos creados" value={String(today.created)} />
          <Stat label="Entregados" value={String(today.delivered)} />
          <Stat label="Cancelados" value={String(today.cancelled)} />
          <Stat label="GMV" value={formatARS(today.gmv)} />
          <Stat label="Comisiones Piki" value={formatARS(today.commission)} />
          <Stat label="Pago a comercios" value={formatARS(today.payout)} />
          <Stat
            label="Distancia total"
            value={`${today.distance.toFixed(1)} km`}
          />
        </div>
      </section>

      <section>
        <h2 className="text-headline-md font-bold mb-3">Últimos 7 días</h2>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          <Stat label="Pedidos creados" value={String(week.created)} />
          <Stat label="Entregados" value={String(week.delivered)} />
          <Stat label="Cancelados" value={String(week.cancelled)} />
          <Stat label="GMV" value={formatARS(week.gmv)} />
          <Stat label="Comisiones Piki" value={formatARS(week.commission)} />
          <Stat label="Pago a comercios" value={formatARS(week.payout)} />
          <Stat
            label="Distancia total"
            value={`${week.distance.toFixed(1)} km`}
          />
        </div>
      </section>
    </div>
  );
}

function Stat({
  label,
  value,
  accent,
}: {
  label: string;
  value: string;
  accent?: boolean;
}) {
  return (
    <div
      className={`rounded-2xl p-4 shadow-card ${
        accent ? "bg-primary text-on-primary" : "bg-surface-container-lowest"
      }`}
    >
      <p
        className={
          accent
            ? "text-label-md opacity-90"
            : "text-label-md text-on-surface-variant"
        }
      >
        {label}
      </p>
      <p className="text-headline-lg font-bold">{value}</p>
    </div>
  );
}
