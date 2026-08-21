import Link from "next/link";
import { orderCode } from "@/lib/order-code";
import Image from "next/image";
import { ListOrdered, ChevronRight } from "@/components/icons";
import { getCurrentUser } from "@/lib/supabase/auth";
import { getMyOrders } from "@/lib/queries";
import { formatARS, formatDateTimeAR, orderTotalCharged } from "@/lib/utils";
import { OrdersWatcher } from "@/components/realtime/orders-watcher";
import { RepeatOrderButton } from "./[id]/_client";

const STATUS_BADGE: Record<string, { label: string; cls: string; dot: string }> = {
  pending_payment: {
    label: "Esperando pago",
    cls: "bg-error-container text-on-error-container",
    dot: "bg-error",
  },
  pending_business: {
    label: "Esperando confirmación",
    cls: "bg-tertiary-container/40 text-on-tertiary-container",
    dot: "bg-tertiary",
  },
  rejected_by_business: {
    label: "Rechazado",
    cls: "bg-error-container text-on-error-container",
    dot: "bg-error",
  },
  preparing: {
    label: "Preparando",
    cls: "bg-tertiary-container/40 text-on-tertiary-container",
    dot: "bg-tertiary",
  },
  ready_for_pickup: {
    label: "Listo",
    cls: "bg-tertiary-container/40 text-on-tertiary-container",
    dot: "bg-tertiary",
  },
  awaiting_rider: {
    label: "Buscando rider",
    cls: "bg-primary-container/30 text-on-primary-container",
    dot: "bg-primary animate-ping-slow",
  },
  picked_up: {
    label: "En camino",
    cls: "bg-primary-container/30 text-on-primary-container",
    dot: "bg-primary animate-ping-slow",
  },
  in_transit: {
    label: "En camino",
    cls: "bg-primary-container/30 text-on-primary-container",
    dot: "bg-primary animate-ping-slow",
  },
  delivered: {
    label: "Entregado",
    cls: "bg-success-container text-on-success-container",
    dot: "bg-success",
  },
  cancelled: {
    label: "Cancelado",
    cls: "bg-surface-container-high text-on-surface-variant",
    dot: "bg-outline",
  },
};

export default async function PedidosPage() {
  const user = await getCurrentUser();

  if (!user) {
    return (
      <div className="min-h-[70vh] flex flex-col items-center justify-center px-6 text-center animate-fade-up">
        <div className="size-24 rounded-full bg-primary/10 flex items-center justify-center mb-5">
          <ListOrdered className="size-11 text-primary" />
        </div>
        <h1 className="text-headline-lg font-black text-on-surface mb-2">Tus pedidos</h1>
        <p className="text-body-md text-on-surface-variant mb-8 max-w-xs">
          Iniciá sesión para ver el historial y seguir tus pedidos en vivo.
        </p>
        <Link
          href="/iniciar-sesion?next=/pedidos"
          className="bg-primary text-on-primary px-8 py-3.5 rounded-full font-bold shadow-floating"
        >
          Iniciar sesión
        </Link>
      </div>
    );
  }

  const orders = await getMyOrders();

  if (orders.length === 0) {
    return (
      <div className="min-h-[70vh] flex flex-col items-center justify-center px-6 text-center animate-fade-up">
        <div className="size-24 rounded-full bg-primary/10 flex items-center justify-center mb-5">
          <ListOrdered className="size-11 text-primary" />
        </div>
        <h1 className="text-headline-lg font-black text-on-surface mb-2">Todavía no tenés pedidos</h1>
        <p className="text-body-md text-on-surface-variant mb-8 max-w-xs">
          Cuando confirmes tu primer pedido, lo vas a ver acá con su estado en tiempo real.
        </p>
        <Link
          href="/inicio"
          className="bg-primary text-on-primary px-8 py-3.5 rounded-full font-bold shadow-floating"
        >
          Explorar comercios
        </Link>
      </div>
    );
  }

  const TERMINAL = new Set(["delivered", "cancelled", "rejected_by_business"]);
  const active = orders.filter((o) => !TERMINAL.has(o.status));
  const past = orders.filter((o) => TERMINAL.has(o.status));

  return (
    <div className="max-w-2xl mx-auto px-4 md:px-6 pt-safe-5 pb-10">
      <OrdersWatcher
        channel={`my-orders:${user.id}`}
        filter={`customer_id=eq.${user.id}`}
      />

      <h1 className="text-headline-md font-black text-on-surface mb-5 animate-fade-up">
        Mis pedidos
      </h1>

      {/* Pedidos activos */}
      {active.length > 0 && (
        <div className="mb-6">
          <p className="text-label-md font-bold text-on-surface-variant uppercase tracking-wide mb-2 px-1 animate-fade-up" style={{ animationDelay: "40ms" }}>
            En curso
          </p>
          <ul className="space-y-3">
            {active.map((o, idx) => (
              <OrderCard key={o.id} order={o} idx={idx} highlight />
            ))}
          </ul>
        </div>
      )}

      {/* Historial */}
      {past.length > 0 && (
        <div>
          <p className="text-label-md font-bold text-on-surface-variant uppercase tracking-wide mb-2 px-1 animate-fade-up" style={{ animationDelay: "80ms" }}>
            Historial
          </p>
          <ul className="space-y-3">
            {past.map((o, idx) => (
              <OrderCard key={o.id} order={o} idx={idx + active.length} />
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

type OrderRow = Awaited<ReturnType<typeof getMyOrders>>[number];

function OrderCard({
  order: o,
  idx,
  highlight = false,
}: {
  order: OrderRow;
  idx: number;
  highlight?: boolean;
}) {
  const badge = { ...(STATUS_BADGE[o.status] ?? {
    label: o.status,
    cls: "bg-surface-container-high text-on-surface-variant",
    dot: "bg-outline",
  }) };
  // rider_claim_order asigna el rider sin sacar el pedido de
  // "awaiting_rider" — sin esto el badge sigue diciendo "Buscando rider"
  // aunque ya haya uno yendo a retirarlo.
  if (o.status === "awaiting_rider" && o.rider_id) {
    badge.label = "Rider en camino a retirar";
  }
  // Y si lo entrega el comercio con su propio repartidor no hay ningún rider
  // que buscar: el pedido ya salió del pool de Piki.
  if (o.external_delivery && !o.rider_id) {
    if (o.status === "awaiting_rider" || o.status === "ready_for_pickup") {
      badge.label = "Lo lleva el comercio";
    } else if (o.status === "picked_up" || o.status === "in_transit") {
      badge.label = "En camino con el comercio";
    }
  }
  const business = Array.isArray(o.business) ? o.business[0] : o.business;
  const isTerminal = o.status === "delivered" || o.status === "cancelled";
  const itemsLabel = o.items && o.items.length > 0
    ? `${o.items.length} producto${o.items.length > 1 ? "s" : ""}`
    : null;

  return (
    <li
      className="bg-surface-container-lowest rounded-2xl shadow-card overflow-hidden animate-fade-up"
      style={{ animationDelay: `${Math.min(idx, 6) * 40 + 60}ms`, opacity: 0 }}
    >
      <Link
        href={`/pedidos/${o.id}`}
        className={`piki-pressable flex items-center gap-4 p-4 ${highlight ? "border-l-4 border-primary" : ""}`}
      >
        {/* Imagen del comercio */}
        <div className="relative size-14 rounded-xl overflow-hidden bg-surface-container-high shrink-0">
          {business?.cover_url ? (
            <Image
              src={business.cover_url}
              alt={business.name}
              fill
              sizes="56px"
              className="object-cover"
            />
          ) : (
            <div className="absolute inset-0 bg-gradient-to-br from-primary/20 to-primary/5 flex items-center justify-center">
              <span className="text-body-lg font-black text-primary/40">
                {business?.name?.[0] ?? "?"}
              </span>
            </div>
          )}
        </div>

        {/* Info */}
        <div className="flex-1 min-w-0">
          <div className="flex items-start justify-between gap-2 mb-1">
            <p className="text-body-md font-bold text-on-surface line-clamp-1 flex-1">
              {business?.name ?? "Comercio"}
            </p>
            <span className={`shrink-0 flex items-center gap-1.5 text-label-md font-bold px-2.5 py-1 rounded-full ${badge.cls}`}>
              <span className={`size-1.5 rounded-full shrink-0 ${badge.dot}`} />
              {badge.label}
            </span>
          </div>
          <p className="text-label-md text-on-surface-variant">
            #{orderCode(o.id)}
            {itemsLabel ? ` · ${itemsLabel}` : ""}
            {" · "}
            {formatDateTimeAR(o.created_at, {
              dateStyle: "short",
              timeStyle: "short",
            })}
          </p>
          <p className="text-body-md font-black text-primary mt-1">
            {formatARS(orderTotalCharged(o))}
          </p>
        </div>

        <ChevronRight className="size-5 text-on-surface-variant shrink-0" />
      </Link>

      {/* Repetir pedido */}
      {isTerminal && business?.id && business?.slug && o.items && o.items.length > 0 && (
        <div className="border-t border-outline-variant/30 px-4 py-2.5 flex items-center justify-end">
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
      )}
    </li>
  );
}
