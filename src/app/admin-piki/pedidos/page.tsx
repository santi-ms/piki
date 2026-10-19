import Link from "next/link";
import { getAdminClient } from "@/lib/supabase/admin";
import { formatARS, formatDateTimeAR, orderTotalCharged } from "@/lib/utils";
import { getAdminCityBusinessIds, getAdminCityId } from "@/lib/admin-city";
import { AdminCityBadge } from "../_components/admin-city-badge";
import { RidersOnlineBadge } from "../_components/riders-online-badge";
import { OrdersWatcher } from "@/components/realtime/orders-watcher";

type Scope = "hoy" | "semana" | "todos";

const VALID_SCOPES: Scope[] = ["hoy", "semana", "todos"];

const ORDER_STATUSES = [
  "pending_payment",
  "pending_business",
  "rejected_by_business",
  "preparing",
  "ready_for_pickup",
  "awaiting_rider",
  "picked_up",
  "in_transit",
  "delivered",
  "cancelled",
] as const;

const STATUS_BADGE: Record<string, string> = {
  pending_payment: "bg-surface-container-high text-on-surface-variant",
  pending_business: "bg-error-container text-on-error-container",
  preparing: "bg-tertiary-container/30 text-on-tertiary-container",
  ready_for_pickup: "bg-tertiary-container/30 text-on-tertiary-container",
  awaiting_rider: "bg-secondary-container/30 text-on-secondary-container",
  picked_up: "bg-tertiary-container/30 text-on-tertiary-container",
  in_transit: "bg-tertiary-container/30 text-on-tertiary-container",
  delivered: "bg-success-container text-on-success-container",
  cancelled: "bg-surface-container-high text-on-surface-variant",
  rejected_by_business: "bg-error-container text-on-error-container",
};

const STATUS_LABEL: Record<string, string> = {
  pending_payment: "Pago pendiente",
  pending_business: "Pendiente comercio",
  preparing: "Preparando",
  ready_for_pickup: "Listo",
  awaiting_rider: "Buscando rider",
  picked_up: "Retirado",
  in_transit: "En camino",
  delivered: "Entregado",
  cancelled: "Cancelado",
  rejected_by_business: "Rechazado",
};

const PAYMENT_LABEL: Record<string, string> = {
  mercadopago: "MP",
  cash: "Efectivo",
};

function startOfTodayAR(): Date {
  const now = new Date();
  const arMs = now.getTime() - 3 * 60 * 60 * 1000;
  const arDay = new Date(arMs);
  arDay.setUTCHours(0, 0, 0, 0);
  return new Date(arDay.getTime() + 3 * 60 * 60 * 1000);
}

export default async function AdminPikiOrdersPage(props: {
  searchParams: Promise<{ scope?: string; status?: string }>;
}) {
  const sp = await props.searchParams;
  const scope: Scope = (VALID_SCOPES as string[]).includes(sp.scope ?? "")
    ? (sp.scope as Scope)
    : "hoy";
  const status = sp.status ?? null;

  const admin = getAdminClient();

  // Filtro de ciudad global: los pedidos no tienen city_id, así que
  // filtramos por los comercios de esa ciudad (null = todas).
  const [cityBizIds, cityId] = await Promise.all([
    getAdminCityBusinessIds(),
    getAdminCityId(),
  ]);

  let query = admin
    .from("orders")
    .select(
      "id, order_number, status, total, subtotal, payment_method, payment_status, created_at, is_scheduled, scheduled_for, business_id, external_delivery, customer:profiles!orders_customer_id_fkey(full_name), business:businesses(name, slug), rider:riders(user:profiles!riders_user_id_fkey(full_name))",
    )
    .order("created_at", { ascending: false });

  if (cityBizIds) query = query.in("business_id", cityBizIds);

  if (scope === "hoy") {
    query = query.gte("created_at", startOfTodayAR().toISOString());
  } else if (scope === "semana") {
    const since = new Date(
      startOfTodayAR().getTime() - 6 * 24 * 60 * 60 * 1000,
    );
    query = query.gte("created_at", since.toISOString());
  } else {
    query = query.limit(200);
  }

  if (status && (ORDER_STATUSES as readonly string[]).includes(status)) {
    query = query.eq("status", status as (typeof ORDER_STATUSES)[number]);
  }

  // Conteo inicial de repartidores conectados. Se calcula en el servidor para
  // que el badge no arranque vacío y parpadee; después se mantiene solo por
  // realtime (ver RidersOnlineBadge). Se filtra por la ciudad elegida en el
  // panel: mostrar riders de otra ciudad no dice nada sobre si estos pedidos
  // se van a poder despachar.
  let ridersQuery = admin
    .from("riders")
    .select("availability")
    .eq("status", "active")
    .in("availability", ["online", "on_delivery"]);
  if (cityId) ridersQuery = ridersQuery.eq("city_id", cityId);
  const [{ data, error }, { data: ridersData }] = await Promise.all([
    query,
    ridersQuery,
  ]);
  const rows = data ?? [];
  const ridersOnline =
    ridersData?.filter((r) => r.availability === "online").length ?? 0;
  const ridersOnDelivery =
    ridersData?.filter((r) => r.availability === "on_delivery").length ?? 0;

  return (
    <div className="space-y-6">
      {/* La policy orders_admin_all deja ver todos los pedidos, así que acá el
          alcance es toda la tabla. Se excluye pending_payment: es el estado más
          ruidoso (nace uno por cada checkout iniciado, y un cliente que
          reintenta el pago genera varios seguidos) y no aporta nada operativo,
          porque el comercio todavía no lo vio. Cuando el pago se acredita, el
          pedido pasa a pending_business con un UPDATE que sí llega acá.
          Importa más que en otras pantallas: este panel queda abierto todo el
          día y cada evento dispara un render completo del servidor. */}
      <OrdersWatcher
        channel="admin-piki-orders"
        filter="status=neq.pending_payment"
      />
      <header className="flex items-baseline justify-between gap-3 flex-wrap">
        <div className="flex items-center gap-3 flex-wrap">
          <h1 className="text-headline-lg font-bold">Pedidos</h1>
          <RidersOnlineBadge
            initialOnline={ridersOnline}
            initialOnDelivery={ridersOnDelivery}
            cityId={cityId}
          />
          <AdminCityBadge />
        </div>
        <Link
          href="/admin-piki"
          className="text-body-sm text-on-surface-variant hover:text-on-surface"
        >
          ← Volver
        </Link>
      </header>

      <div className="flex flex-wrap gap-2">
        <ScopeTab scope="hoy" current={scope} status={status} label="Hoy" />
        <ScopeTab
          scope="semana"
          current={scope}
          status={status}
          label="Últimos 7 días"
        />
        <ScopeTab
          scope="todos"
          current={scope}
          status={status}
          label="Todos (200)"
        />
      </div>

      <div className="flex flex-wrap gap-2">
        <StatusFilter scope={scope} value={null} current={status} label="Todos los estados" />
        {ORDER_STATUSES.map((s) => (
          <StatusFilter
            key={s}
            scope={scope}
            value={s}
            current={status}
            label={STATUS_LABEL[s] ?? s}
          />
        ))}
      </div>

      {error ? (
        <p className="text-body-md bg-error-container text-on-error-container rounded-2xl p-4">
          {error.message}
        </p>
      ) : rows.length === 0 ? (
        <p className="text-body-md text-on-surface-variant bg-surface-container-lowest rounded-2xl p-6 shadow-card text-center">
          No hay pedidos en esta vista.
        </p>
      ) : (
        <>
          <p className="text-label-md text-on-surface-variant">
            {rows.length} pedido{rows.length === 1 ? "" : "s"}
          </p>
          <div className="overflow-x-auto bg-surface-container-lowest rounded-2xl shadow-card">
            <table className="w-full text-left">
              <thead className="text-label-md text-on-surface-variant">
                <tr className="border-b border-outline-variant/40">
                  <Th>#</Th>
                  <Th>Comercio</Th>
                  <Th>Cliente</Th>
                  <Th>Rider</Th>
                  <Th>Estado</Th>
                  <Th className="text-right">Total</Th>
                  <Th>Pago</Th>
                  <Th>Fecha</Th>
                </tr>
              </thead>
              <tbody>
                {rows.map((o) => {
                  const customer = Array.isArray(o.customer)
                    ? o.customer[0]
                    : o.customer;
                  const business = Array.isArray(o.business)
                    ? o.business[0]
                    : o.business;
                  const rider = Array.isArray(o.rider) ? o.rider[0] : o.rider;
                  const riderUser = rider
                    ? Array.isArray(rider.user)
                      ? rider.user[0]
                      : rider.user
                    : null;
                  const orderHref = `/admin-piki/pedidos/${o.id}`;
                  return (
                    <tr
                      key={o.id}
                      className="border-b border-outline-variant/20 last:border-0 hover:bg-surface-container-low"
                    >
                      <Td>
                        <Link href={orderHref} className="font-semibold hover:underline">
                          #{o.order_number}
                        </Link>
                      </Td>
                      <Td>
                        {business?.slug ? (
                          <Link
                            href={`/admin/${business.slug}`}
                            className="text-primary hover:underline"
                          >
                            {business.name}
                          </Link>
                        ) : (
                          business?.name ?? "—"
                        )}
                      </Td>
                      <Td>
                        <Link href={orderHref} className="block hover:underline">
                          {customer?.full_name ?? "—"}
                        </Link>
                      </Td>
                      <Td>
                        <Link href={orderHref} className="block hover:underline">
                          {riderUser?.full_name ??
                            (o.external_delivery ? (
                              <span className="text-label-md font-semibold px-2 py-0.5 rounded-full bg-tertiary-container/40 text-on-tertiary-container">
                                Externo
                              </span>
                            ) : (
                              "—"
                            ))}
                        </Link>
                      </Td>
                      <Td>
                        <Link href={orderHref}>
                          <span
                            className={`text-label-md font-semibold px-2 py-0.5 rounded-full ${
                              STATUS_BADGE[o.status] ??
                              "bg-surface-container-high"
                            }`}
                          >
                            {STATUS_LABEL[o.status] ?? o.status}
                          </span>
                        </Link>
                      </Td>
                      <Td className="text-right font-semibold">
                        <Link href={orderHref} className="block hover:underline">
                          {formatARS(orderTotalCharged(o))}
                        </Link>
                      </Td>
                      <Td>
                        <Link href={orderHref} className="block hover:underline">
                          <span className="text-label-md">
                            {PAYMENT_LABEL[o.payment_method] ?? o.payment_method}
                          </span>
                          <span className="text-label-md text-on-surface-variant">
                            {" "}
                            · {o.payment_status}
                          </span>
                        </Link>
                      </Td>
                      <Td>
                        <Link href={orderHref} className="block hover:underline">
                          <span className="text-label-md text-on-surface-variant">
                            {formatDateTimeAR(o.created_at, {
                              dateStyle: "short",
                              timeStyle: "short",
                            })}
                          </span>
                          {/* Un pedido programado se ve "atrasado" en esta
                              lista: entró hace tres horas y sigue en preparing.
                              Sin esta línea, el operador sale a preguntar por
                              un pedido que está esperando su hora. */}
                          {o.is_scheduled && o.scheduled_for ? (
                            <span className="block text-label-md font-semibold text-tertiary">
                              Para las{" "}
                              {formatDateTimeAR(o.scheduled_for, {
                                timeStyle: "short",
                              })}
                            </span>
                          ) : null}
                        </Link>
                      </Td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  );
}

function buildHref(scope: Scope, status: string | null) {
  const params = new URLSearchParams();
  params.set("scope", scope);
  if (status) params.set("status", status);
  return `/admin-piki/pedidos?${params.toString()}`;
}

function ScopeTab({
  scope,
  current,
  status,
  label,
}: {
  scope: Scope;
  current: Scope;
  status: string | null;
  label: string;
}) {
  const active = scope === current;
  return (
    <Link
      href={buildHref(scope, status)}
      className={`px-4 py-2 rounded-full text-body-sm font-semibold ${
        active
          ? "bg-primary text-on-primary"
          : "bg-surface-container text-on-surface-variant"
      }`}
    >
      {label}
    </Link>
  );
}

function StatusFilter({
  scope,
  value,
  current,
  label,
}: {
  scope: Scope;
  value: string | null;
  current: string | null;
  label: string;
}) {
  const active = (current ?? null) === (value ?? null);
  return (
    <Link
      href={buildHref(scope, value)}
      className={`px-3 py-1 rounded-full text-label-md font-semibold ${
        active
          ? "bg-on-surface text-on-primary"
          : "bg-surface-container-lowest text-on-surface-variant"
      }`}
    >
      {label}
    </Link>
  );
}

function Th({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <th
      className={`px-4 py-3 font-semibold whitespace-nowrap ${className ?? ""}`}
    >
      {children}
    </th>
  );
}

function Td({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <td className={`px-4 py-3 text-body-sm ${className ?? ""}`}>{children}</td>
  );
}
