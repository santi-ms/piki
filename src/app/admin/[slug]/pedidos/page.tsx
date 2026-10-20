import Link from "next/link";
import { orderCode } from "@/lib/order-code";
import { CuentaRegresiva } from "../../_components/cuenta-regresiva";
import { notFound } from "next/navigation";
import {
  getMyBusinessBySlug,
  getBusinessOrders,
  getBusinessOrdersPaged,
  ORDERS_PAGE_SIZE,
} from "@/lib/owner-queries";
import { formatARS, formatDateTimeAR, orderTotalCharged } from "@/lib/utils";
import { OrdersWatcher } from "@/components/realtime/orders-watcher";
import { EmptyState } from "@/components/empty-state";
import { ChevronLeft, ChevronRight, Receipt } from "@/components/icons";
import { CardActions } from "./card-actions";

export default async function AdminOrdersPage(props: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ scope?: "all" | "active"; p?: string; stage?: string }>;
}) {
  const { slug } = await props.params;
  const { scope = "active", p = "0", stage = "all" } = await props.searchParams;
  const page = Math.max(0, parseInt(p, 10) || 0);

  const business = await getMyBusinessBySlug(slug);
  if (!business) notFound();

  // Activos: todos de una (urgency-sorted). Historial: paginado.
  let orders: Awaited<ReturnType<typeof getBusinessOrders>>;
  let total = 0;

  if (scope === "all") {
    const result = await getBusinessOrdersPaged(business.id, page);
    orders = result.orders;
    total = result.total;
  } else {
    orders = await getBusinessOrders(business.id, "active");
  }

  const stages = [
    { key: "all", label: "Todos los activos", statuses: [] as string[] },
    { key: "accept", label: "Por aceptar", statuses: ["pending_business"] },
    { key: "prepare", label: "En preparación", statuses: ["preparing"] },
    { key: "ready", label: "Listos", statuses: ["ready_for_pickup", "awaiting_rider"] },
    { key: "delivery", label: "En reparto", statuses: ["picked_up", "in_transit"] },
  ];
  const selectedStage = stages.find((item) => item.key === stage) ?? stages[0];
  const visibleOrders = scope === "active" && selectedStage.key !== "all"
    ? orders.filter((order) => selectedStage.statuses.includes(order.status))
    : orders;

  // Tiempo de esta respuesta dinámica del servidor, compartido por todas las filas.
  // eslint-disable-next-line react-hooks/purity
  const renderedAt = Date.now();
  const totalPages = scope === "all" ? Math.ceil(total / ORDERS_PAGE_SIZE) : 1;
  const baseUrl = `/admin/${slug}/pedidos?scope=all`;

  return (
    <div className="px-4 md:px-8 py-6 max-w-5xl mx-auto">
      <OrdersWatcher
        channel={`admin-orders:${business.id}`}
        filter={`business_id=eq.${business.id}`}
      />
      <h1 className="text-headline-lg font-bold mb-1">Pedidos</h1>
      <p className="text-body-sm text-on-surface-variant mb-4">
        Gestioná lo que está entrando ahora.
      </p>

      <div className="inline-flex gap-1 mb-4 bg-surface-container rounded-full p-1">
        <Tab href={`/admin/${slug}/pedidos`} active={scope === "active"}>
          Activos
        </Tab>
        <Tab href={`/admin/${slug}/pedidos?scope=all`} active={scope === "all"}>
          Todos
          {scope === "all" && total > 0 && (
            <span className="ml-1.5 bg-surface-container-high text-on-surface px-1.5 py-0.5 rounded-full text-[11px] font-bold">
              {total}
            </span>
          )}
        </Tab>
      </div>

      {scope === "active" && orders.length > 0 && (
        <nav aria-label="Filtrar pedidos por etapa" className="flex flex-wrap gap-2 mb-5">
          {stages.map((item) => {
            const count = item.key === "all" ? orders.length : orders.filter((order) => item.statuses.includes(order.status)).length;
            return <Link key={item.key} href={`/admin/${slug}/pedidos?stage=${item.key}`} aria-current={selectedStage.key === item.key ? "page" : undefined}
              className={`min-h-11 inline-flex items-center gap-2 rounded-full border px-3 text-body-sm font-semibold ${selectedStage.key === item.key ? "bg-primary text-on-primary border-primary" : "bg-surface-container-lowest border-outline-variant text-on-surface-variant"}`}>
              {item.label}<span className="tabular-nums">{count}</span>
            </Link>;
          })}
        </nav>
      )}
      {visibleOrders.length === 0 ? (
        <EmptyState
          icon={<Receipt className="size-9" />}
          title={
            scope === "active"
              ? selectedStage.key === "all" ? "No hay pedidos activos" : `No hay pedidos en «${selectedStage.label}»`
              : "Todavía no hay pedidos"
          }
          description={
            scope === "active"
              ? "Cuando entre un pedido nuevo, te avisamos al toque y aparece acá."
              : "Cuando recibas tu primer pedido, lo vas a ver en esta lista."
          }
        />
      ) : (
        <>
          {/* En desktop dos columnas: las tarjetas ahora traen ítems y
              acciones, y una sola columna en un monitor era una tira con
              margen muerto a los costados. */}
          <ul className="space-y-3 lg:space-y-0 lg:grid lg:grid-cols-2 lg:gap-3 lg:items-start">
            {visibleOrders.map((o) => {
              const items = o.items ?? [];
              const visibles = items.slice(0, 3);
              const resto = items.length - visibles.length;
              return (
                <li key={o.id}>
                  {/* El borde izquierdo repite el color del estado: en una
                      lista larga el ojo agrupa por color sin leer cada badge —
                      lo pendiente (rojo) salta solo. Las acciones van FUERA
                      del Link: un dedo apurado que erra el botón no tiene que
                      terminar navegando al detalle. */}
                  <div
                    className={`bg-surface-container-lowest rounded-2xl p-4 shadow-card border-l-4 ${statusEdge(
                      o.status as string,
                    )}`}
                  >
                    <Link
                      href={`/admin/${slug}/pedidos/${o.id}`}
                      className="block"
                    >
                      <div className="flex items-baseline justify-between gap-3">
                        <p className="text-body-md font-bold">
                          #{orderCode(o.id)}
                          <span className="text-on-surface-variant font-normal">
                            {" "}
                            · {o.customer?.full_name ?? "Cliente"}
                          </span>
                        </p>
                        <p className="text-body-md font-bold shrink-0">
                          {formatARS(orderTotalCharged(o))}
                        </p>
                      </div>
                      <div className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1">
                        <StatusBadge
                          status={o.status as string}
                          hasRider={Boolean(o.rider_id)}
                          externalBy={o.external_delivery ? o.external_delivery_by : null}
                        />
                        {o.is_scheduled && o.scheduled_for ? (
                          <span className="text-label-md font-semibold px-2 py-0.5 rounded-full bg-tertiary-container/40 text-on-tertiary-container">
                            Programado ·{" "}
                            {formatDateTimeAR(o.scheduled_for, {
                              dateStyle: "short",
                              timeStyle: "short",
                            })}
                          </span>
                        ) : null}
                        <span className="text-body-sm text-on-surface-variant">
                          {formatDateTimeAR(o.created_at, {
                            dateStyle: "short",
                            timeStyle: "short",
                          })}
                        </span>
                        <ElapsedLabel
                          createdAt={o.created_at}
                          status={o.status as string}
                          now={renderedAt}
                        />
                        {/* El reloj de los 15 minutos, también acá: en esta
                            lista se veía "hace 12 min" y nada decía que a los
                            15 el pedido se cancela solo. */}
                        {o.status === "pending_business" && (
                          <span className="text-label-md">
                            {"· quedan "}
                            <CuentaRegresiva
                              createdAt={o.created_at}
                              minutos={15}
                              isScheduled={Boolean(o.is_scheduled)}
                            />
                          </span>
                        )}
                      </div>
                      {/* Lo que hay que preparar, sin entrar al detalle. Tres
                          renglones alcanzan para la mayoría; el resto se
                          resume para que las tarjetas queden parejas. */}
                      {visibles.length > 0 && (
                        <ul className="mt-3 pt-3 border-t border-outline-variant/60 space-y-1">
                          {visibles.map((it) => (
                            <li
                              key={it.id}
                              className="flex items-baseline gap-2 text-body-sm"
                            >
                              <span className="font-bold shrink-0">
                                {it.quantity}×
                              </span>
                              <span className="min-w-0 truncate">
                                {it.product_name}
                              </span>
                              <span className="ml-auto shrink-0 text-on-surface-variant">
                                {formatARS(Number(it.subtotal))}
                              </span>
                            </li>
                          ))}
                          {resto > 0 && (
                            <li className="text-label-md text-on-surface-variant">
                              +{resto} más…
                            </li>
                          )}
                        </ul>
                      )}
                    </Link>
                    <CardActions
                      slug={slug}
                      orderId={o.id}
                      status={o.status as string}
                    />
                  </div>
                </li>
              );
            })}
          </ul>

          {/* Paginación — solo en vista "Todos" cuando hay más de una página */}
          {scope === "all" && totalPages > 1 && (
            <nav
              className="flex items-center justify-between mt-6 pt-4 border-t border-outline-variant/60"
              aria-label="Paginación de pedidos"
            >
              <Link
                href={page > 0 ? `${baseUrl}&p=${page - 1}` : "#"}
                aria-disabled={page === 0}
                className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-body-sm font-semibold ${
                  page === 0
                    ? "text-on-surface-variant/40 pointer-events-none"
                    : "bg-surface-container text-on-surface hover:bg-surface-container-high"
                }`}
              >
                <ChevronLeft className="size-4" />
                Anterior
              </Link>

              <p className="text-body-sm text-on-surface-variant">
                Página <strong className="text-on-surface">{page + 1}</strong>{" "}
                de <strong className="text-on-surface">{totalPages}</strong>
              </p>

              <Link
                href={page < totalPages - 1 ? `${baseUrl}&p=${page + 1}` : "#"}
                aria-disabled={page >= totalPages - 1}
                className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-body-sm font-semibold ${
                  page >= totalPages - 1
                    ? "text-on-surface-variant/40 pointer-events-none"
                    : "bg-surface-container text-on-surface hover:bg-surface-container-high"
                }`}
              >
                Siguiente
                <ChevronRight className="size-4" />
              </Link>
            </nav>
          )}
        </>
      )}
    </div>
  );
}

// El borde de color de la tarjeta, por familia de estado: rojo lo que espera
// una decisión, ámbar lo que está en curso, verde lo terminado bien, gris lo
// terminado mal. Mismo criterio que STATUS_BADGE, en trazo.
function statusEdge(status: string): string {
  if (status === "pending_business" || status === "rejected_by_business")
    return "border-l-error";
  if (status === "delivered") return "border-l-success";
  if (status === "cancelled") return "border-l-outline-variant";
  return "border-l-tertiary/60";
}

// Control segmentado: el activo es la "tecla hundida" (blanco sobre gris), no
// un botón primario. Naranja sólido acá competía con las acciones reales de la
// página, y un filtro no es una acción.
function Tab({
  href,
  active,
  children,
}: {
  href: string;
  active: boolean;
  children: React.ReactNode;
}) {
  return (
    <Link
      href={href}
      aria-current={active ? "page" : undefined}
      // py-3 (no py-1.5): con text-body-sm da 44px, el mínimo táctil. Son los
      // dos filtros que el comercio toca todo el día desde el teléfono y medían
      // 32px.
      className={`px-4 py-3 rounded-full text-body-sm font-semibold transition-colors ${
        active
          ? "bg-surface-container-lowest text-on-surface shadow-card"
          : "text-on-surface-variant hover:text-on-surface"
      }`}
    >
      {children}
    </Link>
  );
}

const STATUS_BADGE: Record<string, string> = {
  pending_business: "bg-error-container text-on-error-container",
  preparing: "bg-tertiary-container/40 text-on-tertiary-container",
  ready_for_pickup: "bg-tertiary-container/40 text-on-tertiary-container",
  awaiting_rider: "bg-tertiary-container/40 text-on-tertiary-container",
  picked_up: "bg-tertiary-container/40 text-on-tertiary-container",
  in_transit: "bg-tertiary-container/40 text-on-tertiary-container",
  delivered: "bg-success-container text-on-success-container",
  cancelled: "bg-surface-container-high text-on-surface",
  rejected_by_business: "bg-error-container text-on-error-container",
};
const STATUS_LABEL: Record<string, string> = {
  pending_business: "Pendiente",
  preparing: "Preparando",
  ready_for_pickup: "Listo",
  awaiting_rider: "Buscando rider",
  picked_up: "Retirado",
  in_transit: "En camino",
  delivered: "Entregado",
  cancelled: "Cancelado",
  rejected_by_business: "Rechazado",
};
function StatusBadge({
  status,
  hasRider,
  externalBy,
}: {
  status: string;
  hasRider?: boolean;
  // Con repartidor propio no hay rider que buscar ni esperar: el badge tiene
  // que decir de un vistazo cuáles despachó el comercio, para no abrirlos de
  // a uno cuando hay varios activos.
  externalBy?: string | null;
}) {
  if (externalBy === "business") {
    return (
      <span className="text-label-md font-semibold px-2 py-0.5 rounded-full bg-tertiary-container/40 text-on-tertiary-container whitespace-nowrap">
        Tu repartidor
      </span>
    );
  }
  if (externalBy === "piki") {
    return (
      <span className="text-label-md font-semibold px-2 py-0.5 rounded-full bg-surface-container-high text-on-surface whitespace-nowrap">
        Entrega externa
      </span>
    );
  }
  // rider_claim_order asigna el rider sin sacar el pedido de
  // "awaiting_rider" — sin esto el badge sigue diciendo "Buscando rider"
  // aunque ya haya uno yendo a retirarlo.
  const label =
    status === "awaiting_rider" && hasRider
      ? "Rider en camino a retirar"
      : (STATUS_LABEL[status] ?? status);
  return (
    <span
      className={`shrink-0 text-label-md font-semibold px-2 py-0.5 rounded-full ${
        STATUS_BADGE[status] ?? "bg-surface-container-high"
      }`}
    >
      {label}
    </span>
  );
}

function ElapsedLabel({
  createdAt,
  status,
  now,
}: {
  createdAt: string;
  status: string;
  now: number;
}) {
  const mins = Math.max(
    0,
    Math.floor((now - new Date(createdAt).getTime()) / 60_000),
  );
  const label = mins < 1 ? "recién" : `hace ${mins} min`;
  const urgent = status === "pending_business" && mins > 5;
  return (
    <span
      className={`text-label-md font-semibold ${
        urgent ? "text-error" : "text-on-surface-variant"
      }`}
    >
      · {label}
    </span>
  );
}
