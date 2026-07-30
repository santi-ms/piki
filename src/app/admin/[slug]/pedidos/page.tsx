import Link from "next/link";
import { orderCode } from "@/lib/order-code";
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

export default async function AdminOrdersPage(props: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ scope?: "all" | "active"; p?: string }>;
}) {
  const { slug } = await props.params;
  const { scope = "active", p = "0" } = await props.searchParams;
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

      <div className="flex gap-2 mb-4">
        <Tab href={`/admin/${slug}/pedidos`} active={scope === "active"}>
          Activos
        </Tab>
        <Tab href={`/admin/${slug}/pedidos?scope=all`} active={scope === "all"}>
          Todos
          {scope === "all" && total > 0 && (
            <span className="ml-1.5 bg-surface-container-high text-on-surface-variant px-1.5 py-0.5 rounded-full text-[11px] font-bold">
              {total}
            </span>
          )}
        </Tab>
      </div>

      {orders.length === 0 ? (
        <EmptyState
          icon={<Receipt className="size-9" />}
          title={
            scope === "active"
              ? "No hay pedidos activos"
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
          <ul className="space-y-3">
            {orders.map((o) => (
              <li key={o.id}>
                <Link
                  href={`/admin/${slug}/pedidos/${o.id}`}
                  className="block bg-surface-container-lowest rounded-2xl p-4 shadow-card hover:-translate-y-0.5 transition-transform"
                >
                  <div className="flex items-center justify-between gap-3 mb-1">
                    <p className="text-body-md font-semibold">
                      Pedido #{orderCode(o.id)}
                      <span className="text-on-surface-variant font-normal">
                        {" "}
                        · {o.customer?.full_name ?? "Cliente"}
                      </span>
                    </p>
                    <div className="flex flex-col items-end gap-1">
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
                    </div>
                  </div>
                  <p className="text-body-sm text-on-surface-variant flex flex-wrap items-center gap-x-2">
                    <span>
                      {o.items?.length ?? 0} producto(s) ·{" "}
                      {formatDateTimeAR(o.created_at, {
                        dateStyle: "short",
                        timeStyle: "short",
                      })}
                    </span>
                    <ElapsedLabel
                      createdAt={o.created_at}
                      status={o.status as string}
                    />
                  </p>
                  <p className="text-body-md font-bold text-primary mt-1">
                    {formatARS(orderTotalCharged(o))}
                  </p>
                </Link>
              </li>
            ))}
          </ul>

          {/* Paginación — solo en vista "Todos" cuando hay más de una página */}
          {scope === "all" && totalPages > 1 && (
            <nav
              className="flex items-center justify-between mt-6 pt-4 border-t border-outline-variant/40"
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
      className={`px-4 py-2 rounded-full text-body-sm font-semibold ${
        active
          ? "bg-primary text-on-primary"
          : "bg-surface-container text-on-surface-variant"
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
  cancelled: "bg-surface-container-high text-on-surface-variant",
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
      <span className="text-label-md font-semibold px-2 py-0.5 rounded-full bg-surface-container-high text-on-surface-variant whitespace-nowrap">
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
}: {
  createdAt: string;
  status: string;
}) {
  const mins = Math.max(
    0,
    Math.floor((Date.now() - new Date(createdAt).getTime()) / 60_000),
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
