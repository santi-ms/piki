import Link from "next/link";
import { getAdminClient } from "@/lib/supabase/admin";
import type { Database } from "@/lib/supabase/types";
import { formatARS, orderMargin } from "@/lib/utils";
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
  created_at: string;
  status: string;
  total: number;
  subtotal: number;
  payment_method: string | null;
  delivery_fee: number | null;
  discount: number | null;
  cash_service_fee: number | null;
  commission_amount: number;
  markup_amount?: number | null;
  business_payout: number;
  external_delivery: boolean | null;
  external_delivery_cost: number | null;
  rider_payout_delivery_fee: number | null;
  discount_by_business: boolean | null;
  distance_km: number | null;
  delivered_at: string | null;
  cancelled_at: string | null;
};

// La comisión sola NO es la ganancia: el cargo de servicio suele ser más plata
// que ella, y el envío puede dar negativo cuando el repartidor cobra más de lo
// que se le cobró al cliente. Esta pantalla mostraba únicamente la comisión, o
// sea menos de la mitad de lo que entra, y no descontaba nada de lo que sale.
// Ahora suma las cuatro puntas con orderMargin(), la misma cuenta que se ve en
// cada pedido — así el total de acá es la suma de los que se ven allá.
function aggregate(rows: OrderRow[]) {
  let created = 0;
  let delivered = 0;
  let cancelled = 0;
  let gmv = 0;
  let commission = 0;
  let markup = 0;
  let payout = 0;
  let distance = 0;
  let serviceFee = 0;
  let deliveryFee = 0;
  let discount = 0;
  let riderCost = 0;
  let net = 0;
  let perdidos = 0;
  for (const r of rows) {
    created++;
    if (r.status === "delivered") {
      delivered++;
      gmv += Number(r.total) || 0;
      payout += Number(r.business_payout) || 0;
      distance += Number(r.distance_km) || 0;
      const m = orderMargin(r);
      commission += m.commission;
      markup += m.markup;
      serviceFee += m.serviceFee;
      deliveryFee += m.deliveryFee;
      discount += m.discount;
      riderCost += m.riderCost;
      net += m.net;
      if (m.net < 0) perdidos++;
    } else if (r.status === "cancelled" || r.status === "rejected_by_business") {
      cancelled++;
    }
  }
  return {
    created,
    delivered,
    cancelled,
    gmv,
    commission,
    markup,
    payout,
    distance,
    serviceFee,
    deliveryFee,
    discount,
    riderCost,
    net,
    perdidos,
  };
}

export default async function MetricasPage() {
  const admin = getAdminClient();

  const todayStart = startOfTodayAR();
  const weekStart = new Date(todayStart.getTime() - 6 * 24 * 60 * 60 * 1000);
  // Mes calendario, no "últimos 30 días": lo que se compara contra los gastos
  // fijos y contra el mes anterior es el mes corrido.
  const monthStart = (() => {
    const ar = new Date(todayStart.getTime() - 3 * 60 * 60 * 1000);
    return new Date(Date.UTC(ar.getUTCFullYear(), ar.getUTCMonth(), 1, 3, 0, 0));
  })();

  // Filtro de ciudad global. Los pedidos se filtran por sus comercios; los
  // comercios y riders por city_id. null = todas las ciudades.
  const [cityId, cityBizIds] = await Promise.all([
    getAdminCityId(),
    getAdminCityBusinessIds(),
  ]);

  // En una sola línea a propósito: supabase-js infiere las columnas del texto
  // literal, y partirlo en una concatenación le hace perder los tipos.
  const orderCols =
    "created_at, status, total, subtotal, payment_method, delivery_fee, discount, cash_service_fee, commission_amount, markup_amount, business_payout, external_delivery, external_delivery_cost, rider_payout_delivery_fee, discount_by_business, distance_km, delivered_at, cancelled_at";

  // Una sola lectura para las tres ventanas. Al principio del mes la semana
  // puede empezar en el mes anterior, así que usamos la fecha más antigua.
  const since = new Date(Math.min(weekStart.getTime(), monthStart.getTime()));
  async function getOrders() {
    const rows: OrderRow[] = [];
    const pageSize = 1000;
    // Supabase limita las respuestas: paginar impide mostrar ganancias
    // incompletas cuando la ventana tiene más de mil pedidos.
    for (let offset = 0; ; offset += pageSize) {
      let query = admin
        .from("orders")
        .select(orderCols)
        .gte("created_at", since.toISOString())
        .order("created_at")
        .order("id")
        .range(offset, offset + pageSize - 1);
      if (cityBizIds) query = query.in("business_id", cityBizIds);
      const { data, error } = await query;
      if (error) return { data: null, error };
      rows.push(...(data ?? []));
      if (!data || data.length < pageSize) return { data: rows, error: null };
    }
  }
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
    ordersActiveQ = ordersActiveQ.in("business_id", cityBizIds);
  }
  if (cityId) {
    bizActiveQ = bizActiveQ.eq("city_id", cityId);
    ridersOnlineQ = ridersOnlineQ.eq("city_id", cityId);
  }

  const [orders, bizActive, ridersOnline, ordersActive] =
    await Promise.all([getOrders(), bizActiveQ, ridersOnlineQ, ordersActiveQ]);

  // Mismo motivo que en liquidación: con `?? []`, una consulta caída da todos
  // los tiles en cero, que es indistinguible de un día sin ventas. Acá es peor
  // que en liquidación, porque la única razón para abrir esta pantalla es
  // comparar contra lo normal — y un cero falso parece una caída del negocio.
  const fallas: string[] = [
    ["pedidos", orders.error],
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

  const rows = orders.data ?? [];
  const today = aggregate(rows.filter((o) => Date.parse(o.created_at) >= todayStart.getTime()));
  const week = aggregate(rows.filter((o) => Date.parse(o.created_at) >= weekStart.getTime()));
  const month = aggregate(rows.filter((o) => Date.parse(o.created_at) >= monthStart.getTime()));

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

      {/* Lo primero de la pantalla: cuánto se gana. Antes había que deducirlo
          de "Comisiones Piki", que ni suma el cargo de servicio ni resta lo que
          se le paga al repartidor. */}
      <section>
        <h2 className="text-headline-md font-bold mb-3">Tu ganancia</h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          <Ganancia label="Hoy" data={today} />
          <Ganancia label="Últimos 7 días" data={week} />
          <Ganancia label="Este mes" data={month} />
        </div>
        <p className="text-label-md text-on-surface-variant mt-2">
          Comisión + cargo de servicio + envío cobrado − cupones − lo que se le
          paga al repartidor. Cuenta sólo pedidos entregados.
        </p>
      </section>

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

// Tarjeta de ganancia de una ventana de tiempo. Muestra el neto grande y
// debajo de dónde sale, porque el número solo no dice si hay que cambiar algo:
// un neto flojo con envío muy negativo se arregla distinto que uno con pocas
// ventas.
function Ganancia({
  label,
  data,
}: {
  label: string;
  data: {
    net: number;
    commission: number;
    markup: number;
    serviceFee: number;
    deliveryFee: number;
    discount: number;
    riderCost: number;
    delivered: number;
    perdidos: number;
  };
}) {
  const envioNeto = data.deliveryFee - data.riderCost;
  return (
    <div className="rounded-2xl p-5 shadow-card bg-surface-container-lowest">
      <p className="text-label-md text-on-surface-variant">{label}</p>
      <p
        className={`text-headline-lg font-bold ${
          data.net < 0 ? "text-error" : "text-on-surface"
        }`}
      >
        {formatARS(data.net)}
      </p>
      <p className="text-label-md text-on-surface-variant mb-3">
        {data.delivered} {data.delivered === 1 ? "entrega" : "entregas"}
      </p>
      <dl className="space-y-1 text-body-sm border-t border-outline-variant/40 pt-2">
        <Fila label="Comisión" value={formatARS(data.commission)} />
        {/* Los comercios con comisión 0% no pagan comisión: Piki cobra un
            recargo en los precios. Sólo aparece si hubo alguno. */}
        {data.markup > 0 && (
          <Fila label="Recargo en precios (0%)" value={formatARS(data.markup)} />
        )}
        <Fila label="Cargo de servicio" value={formatARS(data.serviceFee)} />
        <Fila
          label="Envío (cobrado − pagado)"
          value={formatARS(envioNeto)}
          negativo={envioNeto < 0}
        />
        {data.discount > 0 && (
          <Fila
            label="Cupones"
            value={`−${formatARS(data.discount)}`}
            negativo
          />
        )}
      </dl>
      {data.perdidos > 0 && (
        <p className="text-label-md text-on-error-container bg-error-container rounded-lg px-2 py-1 mt-3">
          {data.perdidos}{" "}
          {data.perdidos === 1 ? "pedido dio" : "pedidos dieron"} pérdida
        </p>
      )}
    </div>
  );
}

function Fila({
  label,
  value,
  negativo,
}: {
  label: string;
  value: string;
  negativo?: boolean;
}) {
  return (
    <div className="flex justify-between gap-3">
      <dt className="text-on-surface-variant">{label}</dt>
      <dd className={`font-semibold ${negativo ? "text-error" : ""}`}>
        {value}
      </dd>
    </div>
  );
}
