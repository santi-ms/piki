import Link from "next/link";
import { notFound } from "next/navigation";
import { getMyBusinessBySlug, getBusinessOrders } from "@/lib/owner-queries";
import { formatARS } from "@/lib/utils";
import { OrdersWatcher } from "@/components/realtime/orders-watcher";
import { EmptyState } from "@/components/empty-state";
import { Receipt } from "@/components/icons";

export default async function AdminOrdersPage(props: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ scope?: "all" | "active" }>;
}) {
  const { slug } = await props.params;
  const { scope = "active" } = await props.searchParams;
  const business = await getMyBusinessBySlug(slug);
  if (!business) notFound();

  const orders = await getBusinessOrders(business.id, scope);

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
        <ul className="space-y-3">
          {orders.map((o) => (
            <li key={o.id}>
              <Link
                href={`/admin/${slug}/pedidos/${o.id}`}
                className="block bg-surface-container-lowest rounded-2xl p-4 shadow-card hover:-translate-y-0.5 transition-transform"
              >
                <div className="flex items-center justify-between gap-3 mb-1">
                  <p className="text-body-md font-semibold">
                    Pedido #{o.order_number}
                    <span className="text-on-surface-variant font-normal">
                      {" "}
                      · {o.customer?.full_name ?? "Cliente"}
                    </span>
                  </p>
                  <div className="flex flex-col items-end gap-1">
                    <StatusBadge status={o.status as string} />
                    {o.is_scheduled && o.scheduled_for ? (
                      <span className="text-label-md font-semibold px-2 py-0.5 rounded-full bg-tertiary-container/30 text-on-tertiary-container">
                        Programado · {new Date(o.scheduled_for).toLocaleString("es-AR", { dateStyle: "short", timeStyle: "short" })}
                      </span>
                    ) : null}
                  </div>
                </div>
                <p className="text-body-sm text-on-surface-variant flex flex-wrap items-center gap-x-2">
                  <span>
                    {o.items?.length ?? 0} producto(s) ·{" "}
                    {new Date(o.created_at).toLocaleString("es-AR", {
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
                  {formatARS(Number(o.total))}
                </p>
              </Link>
            </li>
          ))}
        </ul>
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
  preparing: "bg-tertiary-container/30 text-on-tertiary-container",
  ready_for_pickup: "bg-tertiary-container/30 text-on-tertiary-container",
  awaiting_rider: "bg-secondary-container/30 text-on-secondary-container",
  picked_up: "bg-tertiary-container/30 text-on-tertiary-container",
  in_transit: "bg-tertiary-container/30 text-on-tertiary-container",
  delivered: "bg-success/15 text-success",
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
function StatusBadge({ status }: { status: string }) {
  return (
    <span
      className={`shrink-0 text-label-md font-semibold px-2 py-0.5 rounded-full ${
        STATUS_BADGE[status] ?? "bg-surface-container-high"
      }`}
    >
      {STATUS_LABEL[status] ?? status}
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
