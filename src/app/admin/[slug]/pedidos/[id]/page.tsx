import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, MapPin } from "@/components/icons";
import { getMyBusinessBySlug, getBusinessOrderById } from "@/lib/owner-queries";
import { getCurrentUser } from "@/lib/supabase/auth";
import { formatARS } from "@/lib/utils";
import { OwnerActions } from "../../../_components/owner-actions";
import { PendingOrderBanner } from "../../../_components/pending-order-banner";
import { OrdersWatcher } from "@/components/realtime/orders-watcher";
import { OrderChat } from "@/components/order-chat";

export default async function AdminOrderDetail(props: {
  params: Promise<{ slug: string; id: string }>;
}) {
  const { slug, id } = await props.params;
  const business = await getMyBusinessBySlug(slug);
  if (!business) notFound();
  const [order, me] = await Promise.all([
    getBusinessOrderById(business.id, id),
    getCurrentUser(),
  ]);
  if (!order) notFound();

  const addr = (order.delivery_address_snapshot ?? {}) as Record<
    string,
    string | number | null
  >;

  return (
    <div className="px-4 md:px-8 py-6 max-w-3xl mx-auto">
      <OrdersWatcher
        channel={`admin-order:${order.id}`}
        filter={`id=eq.${order.id}`}
      />
      <div className="flex items-center gap-3 mb-6">
        <Link
          href={`/admin/${slug}/pedidos`}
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
            {new Date(order.created_at).toLocaleString("es-AR", {
              dateStyle: "short",
              timeStyle: "short",
            })}
          </p>
        </div>
      </div>

      {order.status === "pending_business" ? (
        <PendingOrderBanner
          slug={slug}
          orderId={order.id}
          createdAt={order.created_at}
          paymentStatus={order.payment_status as string}
        />
      ) : null}

      <OwnerActions
        slug={slug}
        orderId={order.id}
        status={order.status as string}
        riderAssigned={Boolean(
          order.rider_id ||
            (Array.isArray(order.rider) ? order.rider[0] : order.rider),
        )}
      />

      {order.is_scheduled && order.scheduled_for ? (
        <section className="bg-tertiary-container/40 border border-outline-variant/40 rounded-2xl p-4 mb-4">
          <p className="text-label-md text-on-surface-variant">
            Pedido programado
          </p>
          <p className="text-body-md font-bold text-on-surface">
            Entrega para el{" "}
            {new Date(order.scheduled_for).toLocaleString("es-AR", {
              dateStyle: "full",
              timeStyle: "short",
            })}
          </p>
        </section>
      ) : null}

      {me && order.status !== "cancelled" ? (
        <OrderChat
          orderId={order.id}
          meId={me.id}
          counterpartName={order.customer?.full_name ?? "el cliente"}
        />
      ) : null}

      <section className="bg-surface-container-lowest rounded-2xl p-5 shadow-card mb-4">
        <h2 className="text-headline-md font-semibold mb-1">Cliente</h2>
        <p className="text-body-md font-semibold">
          {order.customer?.full_name ?? "Cliente"}
        </p>
        {order.customer?.phone ? (
          <p className="text-body-sm text-on-surface-variant">
            {order.customer.phone}
          </p>
        ) : null}
      </section>

      <section className="bg-surface-container-lowest rounded-2xl p-5 shadow-card mb-4">
        <h2 className="text-headline-md font-semibold mb-3">Productos</h2>
        <ul className="space-y-2">
          {order.items?.map((it) => (
            <li
              key={it.id}
              className="flex justify-between text-body-md"
            >
              <span>
                <span className="font-bold text-primary mr-2">
                  ×{it.quantity}
                </span>
                {it.product_name}
              </span>
              <span className="font-semibold">
                {formatARS(Number(it.subtotal))}
              </span>
            </li>
          ))}
        </ul>
        <div className="border-t border-outline-variant/40 mt-3 pt-3 space-y-1 text-body-sm">
          <Row label="Subtotal" value={formatARS(Number(order.subtotal))} />
          <Row
            label={`Envío${
              order.distance_km
                ? ` (${Number(order.distance_km).toFixed(1)} km)`
                : ""
            }`}
            value={formatARS(Number(order.delivery_fee))}
          />
          <Row
            label="Total"
            bold
            value={formatARS(Number(order.total))}
          />
          <p className="text-label-md text-on-surface-variant pt-1">
            Pago:{" "}
            {order.payment_method === "cash" ? "Efectivo" : "Mercado Pago"}
            {order.cash_change_for
              ? ` (cambio para ${formatARS(Number(order.cash_change_for))})`
              : ""}
          </p>
        </div>
      </section>

      <section className="bg-surface-container-lowest rounded-2xl p-5 shadow-card mb-4">
        <h2 className="text-headline-md font-semibold mb-3 flex items-center gap-2">
          <MapPin className="size-5 text-primary" />
          Entrega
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
        {order.customer_notes ? (
          <p className="text-body-sm mt-3 bg-surface-container-low rounded-lg p-3">
            <span className="font-semibold">Aclaraciones:</span>{" "}
            {order.customer_notes}
          </p>
        ) : null}
      </section>
    </div>
  );
}

function Row({
  label,
  value,
  bold,
}: {
  label: string;
  value: string;
  bold?: boolean;
}) {
  return (
    <div
      className={`flex justify-between ${bold ? "text-body-md font-bold pt-1" : ""}`}
    >
      <span className={bold ? "" : "text-on-surface-variant"}>{label}</span>
      <span className={bold ? "text-primary" : ""}>{value}</span>
    </div>
  );
}
