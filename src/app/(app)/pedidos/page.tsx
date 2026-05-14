import Link from "next/link";
import Image from "next/image";
import { ListOrdered } from "@/components/icons";
import { getCurrentUser } from "@/lib/supabase/auth";
import { getMyOrders } from "@/lib/queries";
import { formatARS } from "@/lib/utils";
import { EmptyState } from "@/components/empty-state";
import { OrdersWatcher } from "@/components/realtime/orders-watcher";
import { RepeatOrderButton } from "./[id]/_client";

const STATUS_BADGE: Record<string, { label: string; cls: string }> = {
  pending_payment: {
    label: "Esperando pago",
    cls: "bg-error-container text-on-error-container",
  },
  pending_business: {
    label: "Esperando confirmación",
    cls: "bg-secondary-container/30 text-on-secondary-container",
  },
  rejected_by_business: { label: "Rechazado", cls: "bg-error-container text-on-error-container" },
  preparing: { label: "Preparando", cls: "bg-tertiary-container/30 text-on-tertiary-container" },
  ready_for_pickup: { label: "Listo", cls: "bg-tertiary-container/30 text-on-tertiary-container" },
  awaiting_rider: { label: "Buscando rider", cls: "bg-secondary-container/30 text-on-secondary-container" },
  picked_up: { label: "En camino", cls: "bg-tertiary-container/30 text-on-tertiary-container" },
  in_transit: { label: "En camino", cls: "bg-tertiary-container/30 text-on-tertiary-container" },
  delivered: { label: "Entregado", cls: "bg-success/15 text-success" },
  cancelled: { label: "Cancelado", cls: "bg-surface-container-high text-on-surface-variant" },
};

export default async function PedidosPage() {
  const user = await getCurrentUser();

  if (!user) {
    return (
      <div className="px-4 md:px-12 py-12 max-w-2xl mx-auto">
        <EmptyState
          icon={<ListOrdered className="size-9" />}
          title="Tus pedidos"
          description="Iniciá sesión para ver el historial y seguir tus pedidos en vivo."
          action={
            <Link
              href="/iniciar-sesion?next=/pedidos"
              className="inline-block bg-primary text-on-primary px-5 py-3 rounded-full font-semibold"
            >
              Iniciar sesión
            </Link>
          }
        />
      </div>
    );
  }

  const orders = await getMyOrders();

  if (orders.length === 0) {
    return (
      <div className="px-4 md:px-12 py-12 max-w-2xl mx-auto">
        <EmptyState
          icon={<ListOrdered className="size-9" />}
          title="Todavía no tenés pedidos"
          description="Cuando confirmes tu primer pedido, lo vas a ver acá con su estado en tiempo real."
          action={
            <Link
              href="/inicio"
              className="inline-block bg-primary text-on-primary px-5 py-3 rounded-full font-semibold"
            >
              Explorar comercios
            </Link>
          }
        />
      </div>
    );
  }

  return (
    <div className="max-w-3xl mx-auto px-4 md:px-8 py-6">
      <OrdersWatcher
        channel={`my-orders:${user.id}`}
        filter={`customer_id=eq.${user.id}`}
      />
      <h1 className="text-headline-lg font-bold mb-6">Mis pedidos</h1>
      <ul className="space-y-3">
        {orders.map((o) => {
          const badge = STATUS_BADGE[o.status] ?? {
            label: o.status,
            cls: "bg-surface-container-high text-on-surface-variant",
          };
          const business = Array.isArray(o.business) ? o.business[0] : o.business;
          const isTerminal = o.status === "delivered" || o.status === "cancelled";
          return (
            <li
              key={o.id}
              className="bg-surface-container-lowest rounded-2xl shadow-card overflow-hidden"
            >
              <Link
                href={`/pedidos/${o.id}`}
                className="flex items-center gap-4 p-4 hover:bg-surface-container-low/50 transition-colors"
              >
                {business?.cover_url ? (
                  <div className="relative size-14 rounded-xl overflow-hidden bg-surface-container-high shrink-0">
                    <Image
                      src={business.cover_url}
                      alt={business.name}
                      fill
                      sizes="56px"
                      className="object-cover"
                    />
                  </div>
                ) : (
                  <div className="size-14 rounded-xl bg-surface-container-high shrink-0" />
                )}
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between gap-2 mb-1">
                    <p className="text-body-md font-semibold line-clamp-1">
                      {business?.name}
                    </p>
                    <span
                      className={`shrink-0 text-label-md font-semibold px-2 py-0.5 rounded-full ${badge.cls}`}
                    >
                      {badge.label}
                    </span>
                  </div>
                  <p className="text-body-sm text-on-surface-variant">
                    Pedido #{o.order_number} ·{" "}
                    {new Date(o.created_at).toLocaleString("es-AR", {
                      dateStyle: "short",
                      timeStyle: "short",
                    })}
                  </p>
                  <p className="text-body-md font-bold text-primary mt-1">
                    {formatARS(Number(o.total))}
                  </p>
                </div>
              </Link>
              {isTerminal && business?.id && business?.slug && o.items && o.items.length > 0 ? (
                <div className="border-t border-outline-variant/30 px-4 py-2 flex justify-end">
                  <RepeatOrderButton
                    variant="ghost"
                    business={{ id: business.id, slug: business.slug, name: business.name }}
                    items={o.items.map((it) => ({
                      product_id: it.product_id,
                      product_name: it.product_name,
                      unit_price: Number(it.unit_price),
                      quantity: it.quantity,
                      product_image_url: it.product_image_url,
                    }))}
                  />
                </div>
              ) : null}
            </li>
          );
        })}
      </ul>
    </div>
  );
}

