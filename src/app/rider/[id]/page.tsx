import Link from "next/link";
import { notFound } from "next/navigation";
import {
  ArrowLeft,
  Bike,
  MapPin,
  Clock,
} from "@/components/icons";
import dynamic from "next/dynamic";
import { getRiderOrder, getMyRider } from "@/lib/rider-queries";
import { formatARS } from "@/lib/utils";
import { RiderActions } from "../_components/rider-actions";
import { RiderLocationBroadcaster } from "../_components/rider-location-broadcaster";
import { GpsStatusIndicator } from "../_components/gps-status-indicator";
import { OrdersWatcher } from "@/components/realtime/orders-watcher";

const OrderTrackingMap = dynamic(
  () =>
    import("@/components/order-tracking-map").then((m) => ({
      default: m.OrderTrackingMap,
    })),
  { ssr: false },
);

export default async function RiderOrderDetail(props: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await props.params;
  const [order, rider] = await Promise.all([getRiderOrder(id), getMyRider()]);
  if (!order) notFound();

  const addr = (order.delivery_address_snapshot ?? {}) as Record<
    string,
    string | number | null
  >;
  const isMine = rider && order.rider_id === rider.id;

  return (
    <div className="px-4 md:px-8 py-6 max-w-2xl mx-auto">
      <OrdersWatcher
        channel={`rider-order:${order.id}`}
        filter={`id=eq.${order.id}`}
      />
      <div className="flex items-center gap-3 mb-6">
        <Link
          href="/rider"
          className="size-10 rounded-full bg-surface-container-low flex items-center justify-center"
          aria-label="Volver"
        >
          <ArrowLeft className="size-5" />
        </Link>
        <div>
          <h1 className="text-headline-lg font-bold">
            Pedido #{order.order_number}
          </h1>
          <p className="text-body-sm text-on-surface-variant">
            Ganás{" "}
            <span className="text-primary font-bold">
              {formatARS(Number(order.delivery_fee))}
            </span>
            {order.distance_km
              ? ` · ${Number(order.distance_km).toFixed(1)} km`
              : ""}
          </p>
        </div>
      </div>

      {isMine && (
        <>
          <GpsStatusIndicator
            active={
              order.status === "picked_up" || order.status === "in_transit"
            }
          />
          <RiderActions orderId={order.id} status={order.status as string} />
          <RiderLocationBroadcaster status={order.status as string} />
        </>
      )}

      <OrderTrackingMap
        orderId={order.id}
        status={order.status as string}
        mode="rider"
      />

      <section className="bg-surface-container-lowest rounded-2xl p-5 shadow-card mb-4">
        <h2 className="text-headline-md font-semibold mb-2 flex items-center gap-2">
          <Bike className="size-5 text-primary" />
          Retirar en
        </h2>
        <p className="text-body-md font-semibold">{order.business?.name}</p>
        <p className="text-body-sm text-on-surface-variant">
          {order.business?.street} {order.business?.number ?? ""}
          {order.business?.city ? `, ${order.business.city}` : ""}
        </p>
        {order.business?.phone ? (
          <a
            href={`tel:${order.business.phone}`}
            className="inline-block mt-2 text-primary font-semibold text-body-sm"
          >
            Llamar al comercio
          </a>
        ) : null}
      </section>

      <section className="bg-surface-container-lowest rounded-2xl p-5 shadow-card mb-4">
        <h2 className="text-headline-md font-semibold mb-2 flex items-center gap-2">
          <MapPin className="size-5 text-secondary" />
          Entregar en
        </h2>
        <p className="text-body-md font-semibold">{addr.label}</p>
        <p className="text-body-sm text-on-surface-variant">
          {addr.street} {addr.number ?? ""}
          {addr.apartment ? `, dto ${addr.apartment}` : ""}
          {addr.neighborhood ? ` · ${addr.neighborhood}` : ""}
        </p>
        {addr.reference ? (
          <p className="text-label-md text-on-surface-variant mt-1">
            {addr.reference}
          </p>
        ) : null}
        {order.customer?.full_name ? (
          <p className="text-body-sm mt-2">
            <span className="text-on-surface-variant">Cliente:</span>{" "}
            <span className="font-semibold">{order.customer.full_name}</span>
            {order.customer.phone ? (
              <a
                href={`tel:${order.customer.phone}`}
                className="ml-2 text-primary font-semibold"
              >
                Llamar
              </a>
            ) : null}
          </p>
        ) : null}
      </section>

      <section className="bg-surface-container-lowest rounded-2xl p-5 shadow-card">
        <h2 className="text-headline-md font-semibold mb-2">Pedido</h2>
        <ul className="space-y-1 text-body-sm">
          {order.items?.map((it) => (
            <li key={it.id} className="text-on-surface">
              <span className="text-primary font-bold mr-1">×{it.quantity}</span>
              {it.product_name}
            </li>
          ))}
        </ul>
        <div className="mt-3 pt-3 border-t border-outline-variant/40 text-body-sm">
          <p className="flex items-center gap-1 text-on-surface-variant">
            <Clock className="size-3.5" />
            Cobra:{" "}
            <span className="font-semibold text-on-surface">
              {order.payment_method === "cash"
                ? formatARS(Number(order.total))
                : "Pagado online"}
            </span>
            {order.cash_change_for
              ? ` (cambio para ${formatARS(Number(order.cash_change_for))})`
              : ""}
          </p>
        </div>
      </section>
    </div>
  );
}
