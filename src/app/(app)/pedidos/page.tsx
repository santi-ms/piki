import Link from "next/link";
import Image from "next/image";
import { ListOrdered } from "@/components/icons";
import { createClient } from "@/lib/supabase/server";
import { getMyOrders } from "@/lib/queries";
import { formatARS } from "@/lib/utils";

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
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return (
      <div className="px-4 md:px-12 py-12 max-w-2xl mx-auto text-center">
        <Empty />
        <Link
          href="/iniciar-sesion?next=/pedidos"
          className="inline-block mt-4 bg-primary text-on-primary px-5 py-3 rounded-full font-semibold"
        >
          Iniciar sesión para ver mis pedidos
        </Link>
      </div>
    );
  }

  const orders = await getMyOrders();

  if (orders.length === 0) {
    return (
      <div className="px-4 md:px-12 py-12 max-w-2xl mx-auto text-center">
        <Empty />
      </div>
    );
  }

  return (
    <div className="max-w-3xl mx-auto px-4 md:px-8 py-6">
      <h1 className="text-headline-lg font-bold mb-6">Mis pedidos</h1>
      <ul className="space-y-3">
        {orders.map((o) => {
          const badge = STATUS_BADGE[o.status] ?? {
            label: o.status,
            cls: "bg-surface-container-high text-on-surface-variant",
          };
          return (
            <li key={o.id}>
              <Link
                href={`/pedidos/${o.id}`}
                className="flex items-center gap-4 bg-surface-container-lowest rounded-2xl p-4 shadow-card hover:-translate-y-0.5 transition-transform"
              >
                {o.business?.cover_url ? (
                  <div className="relative size-14 rounded-xl overflow-hidden bg-surface-container-high shrink-0">
                    <Image
                      src={o.business.cover_url}
                      alt={o.business.name}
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
                      {o.business?.name}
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
            </li>
          );
        })}
      </ul>
    </div>
  );
}

function Empty() {
  return (
    <>
      <div className="size-20 mx-auto rounded-full bg-surface-container-high flex items-center justify-center mb-4">
        <ListOrdered className="size-9 text-on-surface-variant" />
      </div>
      <h1 className="text-headline-lg font-bold text-on-surface mb-2">
        Tus pedidos
      </h1>
      <p className="text-body-md text-on-surface-variant">
        Cuando confirmes tu primer pedido, lo vas a ver acá.
      </p>
    </>
  );
}
