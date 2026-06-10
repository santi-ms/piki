import Link from "next/link";
import Image from "next/image";
import { notFound } from "next/navigation";
import {
  ArrowLeft,
  Bike,
  CheckCircle2,
  Clock,
  MapPin,
  Store,
  X,
} from "@/components/icons";
import { getMyOrder, getMyOrderRating } from "@/lib/queries";
import { getCurrentUser } from "@/lib/supabase/auth";
import { formatARS } from "@/lib/utils";
import { OrderChat } from "@/components/order-chat";
// OrderTrackingMap is a client component; it imports Leaflet dynamically
// inside a useEffect so SSR is safe. Importing directly here is fine and
// avoids the next 16 restriction on dynamic({ ssr: false }) in RSCs.
import { OrderTrackingMap } from "@/components/order-tracking-map";
import { ProductImagePlaceholder } from "@/components/product-image-placeholder";
import {
  CustomerCancelMenu,
  MpPaymentBanner,
  NewOrderBanner,
  OrderEta,
  OrderRealtimeWatcher,
  RatingSection,
  RepeatOrderButton,
} from "./_client";
import { OrderHistory } from "./_history";

const STATUS_ICON: Record<string, React.ReactNode> = {
  pending_payment: <Clock className="size-6" />,
  pending_business: <Store className="size-6" />,
  preparing: <Store className="size-6" />,
  ready_for_pickup: <Bike className="size-6" />,
  awaiting_rider: <Bike className="size-6" />,
  picked_up: <Bike className="size-6" />,
  in_transit: <Bike className="size-6" />,
  delivered: <CheckCircle2 className="size-6" />,
  cancelled: <X className="size-6" />,
  rejected_by_business: <X className="size-6" />,
};

const STATUS_LABEL: Record<string, { label: string; description: string }> = {
  pending_payment: {
    label: "Esperando pago",
    description: "Confirmá el pago para que el comercio prepare tu pedido.",
  },
  pending_business: {
    label: "Esperando confirmación",
    description: "El comercio está revisando tu pedido.",
  },
  rejected_by_business: {
    label: "Rechazado",
    description: "El comercio no pudo aceptar este pedido.",
  },
  preparing: {
    label: "En preparación",
    description: "El comercio está cocinando lo tuyo.",
  },
  ready_for_pickup: {
    label: "Listo para retirar",
    description: "Tu pedido espera al rider.",
  },
  awaiting_rider: {
    label: "Buscando rider",
    description: "Estamos asignando un repartidor.",
  },
  picked_up: {
    label: "El rider lo levantó",
    description: "En camino al punto de partida.",
  },
  in_transit: {
    label: "En camino",
    description: "El rider va para tu casa.",
  },
  delivered: {
    label: "Entregado",
    description: "¡Disfrutalo! Te invitamos a calificar.",
  },
  cancelled: {
    label: "Cancelado",
    description: "Este pedido fue cancelado.",
  },
};

export default async function OrderDetailPage(props: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ nuevo?: string; pago?: string }>;
}) {
  const { id } = await props.params;
  const { nuevo, pago } = await props.searchParams;
  const [order, rating, me] = await Promise.all([
    getMyOrder(id),
    getMyOrderRating(id),
    getCurrentUser(),
  ]);
  if (!order) notFound();

  const status = STATUS_LABEL[order.status] ?? {
    label: order.status,
    description: "",
  };
  const addr = (order.delivery_address_snapshot ?? {}) as Record<
    string,
    string | number | null
  >;

  const business = Array.isArray(order.business)
    ? order.business[0]
    : order.business;
  const isTerminal = order.status === "delivered" || order.status === "cancelled";

  return (
    <div className="max-w-2xl mx-auto px-4 md:px-8 py-6">
      <div className="flex items-center gap-3 mb-4">
        <Link
          href="/pedidos"
          className="size-10 rounded-full bg-surface-container-low flex items-center justify-center shrink-0"
          aria-label="Volver"
        >
          <ArrowLeft className="size-5" />
        </Link>
        <div className="flex-1 min-w-0">
          <h1 className="text-headline-lg font-bold">
            Pedido #{order.order_number}
          </h1>
          <p className="text-body-sm text-on-surface-variant truncate">
            En {business?.name}
          </p>
        </div>
        <CustomerCancelMenu orderId={order.id} status={order.status as string} />
      </div>

      <OrderRealtimeWatcher orderId={order.id} status={order.status as string} />

      <NewOrderBanner
        show={Boolean(nuevo)}
        orderId={order.id}
        total={Number(order.total)}
      />
      <MpPaymentBanner pago={pago} />

      <OrderEta
        status={order.status as string}
        createdAt={order.created_at}
        acceptedAt={order.accepted_at}
        prepTimeMinutes={business?.avg_prep_time_minutes ?? null}
        distanceKm={order.distance_km ? Number(order.distance_km) : null}
        extraPrepMinutes={order.extra_prep_minutes ?? 0}
      />

      <RatingSection
        orderId={order.id}
        hasRating={Boolean(rating)}
        status={order.status as string}
        hasRider={Boolean(order.rider_id ?? order.rider)}
      />

      {isTerminal && business?.id && business?.slug && order.items && order.items.length > 0 ? (
        <div className="mb-4 flex justify-end">
          <RepeatOrderButton
            business={{ id: business.id, slug: business.slug, name: business.name }}
            items={order.items.map((it) => ({
              product_id: it.product_id,
              product_name: it.product_name,
              unit_price: Number(it.unit_price),
              quantity: it.quantity,
              product_image_url: it.product_image_url,
            }))}
          />
        </div>
      ) : null}

      {order.is_scheduled && order.scheduled_for ? (
        <section className="bg-tertiary-container/15 border border-tertiary/30 rounded-2xl p-4 mb-4 flex items-center gap-3">
          <Clock className="size-5 text-tertiary shrink-0" />
          <div>
            <p className="text-label-md text-on-surface-variant">Pedido programado</p>
            <p className="text-body-md font-bold">
              {new Date(order.scheduled_for).toLocaleString("es-AR", {
                dateStyle: "full",
                timeStyle: "short",
              })}
            </p>
          </div>
        </section>
      ) : null}

      {me && order.status !== "cancelled" ? (
        <OrderChat
          orderId={order.id}
          meId={me.id}
          counterpartName={business?.name ?? "el comercio"}
        />
      ) : null}

      <section className="bg-surface-container-lowest rounded-2xl p-5 shadow-card mb-4">
        <div className="flex items-center gap-3 mb-5">
          <div
            className={`size-12 rounded-full flex items-center justify-center shrink-0 ${
              order.status === "delivered"
                ? "bg-success/15 text-success"
                : order.status === "cancelled" || order.status === "rejected_by_business"
                ? "bg-error-container text-on-error-container"
                : "bg-primary-container/30 text-primary"
            }`}
          >
            {STATUS_ICON[order.status] ?? <Clock className="size-6" />}
          </div>
          <div>
            <p className="text-headline-md font-semibold">{status.label}</p>
            <p className="text-body-sm text-on-surface-variant">
              {status.description}
            </p>
          </div>
        </div>
        <OrderTimeline status={order.status as string} />
      </section>

      <OrderTrackingMap orderId={order.id} status={order.status as string} />

      {/* Aviso de envío al rider (solo pedidos MP no entregados/cancelados) */}
      {order.payment_method === "mercadopago" &&
        order.status !== "delivered" &&
        order.status !== "cancelled" &&
        Number(order.delivery_fee ?? 0) > 0 && (
          <section className="bg-tertiary-container/20 border border-tertiary/30 rounded-2xl p-4 mb-4 flex items-start gap-3">
            <Bike className="size-5 text-tertiary shrink-0 mt-0.5" />
            <div>
              <p className="text-body-md font-semibold text-on-surface">
                Pagá el envío al rider
              </p>
              <p className="text-body-sm text-on-surface-variant mt-0.5">
                El costo de envío es{" "}
                <span className="font-semibold text-on-surface">
                  {formatARS(Number(order.delivery_fee))}
                </span>
                . Podés pagarlo por transferencia o efectivo cuando el rider
                llegue con tu pedido.
              </p>
            </div>
          </section>
        )}

      <RiderCard order={order} />

      <OrderHistory
        createdAt={order.created_at}
        acceptedAt={order.accepted_at}
        readyAt={order.ready_at}
        pickedUpAt={order.picked_up_at}
        deliveredAt={order.delivered_at}
        cancelledAt={order.cancelled_at}
        riderArrivedAt={order.rider_arrived_at_business_at}
        status={order.status as string}
      />

      <section className="bg-surface-container-lowest rounded-2xl p-5 shadow-card mb-4">
        <h2 className="text-headline-md font-semibold mb-3">Productos</h2>
        <ul className="space-y-3">
          {order.items?.map((it) => (
            <li key={it.id} className="flex items-center gap-3">
              {it.product_image_url ? (
                <div className="relative size-14 rounded-lg overflow-hidden bg-surface-container-high">
                  <Image
                    src={it.product_image_url}
                    alt={it.product_name}
                    fill
                    sizes="56px"
                    className="object-cover"
                  />
                </div>
              ) : (
                <ProductImagePlaceholder size="sm" />
              )}
              <div className="flex-1 min-w-0">
                <p className="text-body-md font-semibold line-clamp-1">
                  {it.product_name}
                </p>
                <p className="text-body-sm text-on-surface-variant">
                  {it.quantity}× {formatARS(Number(it.unit_price))}
                </p>
              </div>
              <p className="text-body-md font-semibold">
                {formatARS(Number(it.subtotal))}
              </p>
            </li>
          ))}
        </ul>
      </section>

      <section className="bg-surface-container-lowest rounded-2xl p-5 shadow-card mb-4">
        <h2 className="text-headline-md font-semibold mb-3">Resumen</h2>
        <dl className="space-y-2 text-body-md">
          <Row label="Subtotal" value={formatARS(Number(order.subtotal))} />
          {Number(order.discount ?? 0) > 0 && (
            <Row
              label={<span className="text-success">Descuento</span>}
              value={
                <span className="text-success font-semibold">
                  -{formatARS(Number(order.discount))}
                </span>
              }
            />
          )}
          {order.payment_method === "mercadopago" && (
            <Row
              label={
                <span className="text-on-surface-variant">
                  Cargo de servicio (4%)
                </span>
              }
              value={formatARS(Math.round(Number(order.subtotal) * 0.04))}
            />
          )}
          <Row
            label={
              <span className="flex items-center gap-1.5">
                <Bike className="size-4" />
                Envío
                {order.distance_km
                  ? ` (${Number(order.distance_km).toFixed(1)} km)`
                  : ""}
              </span>
            }
            value={formatARS(Number(order.delivery_fee))}
          />
          <Row
            label={<span className="font-bold">Total</span>}
            value={
              <span className="font-bold text-primary">
                {formatARS(
                  Number(order.total) +
                    (order.payment_method === "mercadopago"
                      ? Math.round(Number(order.subtotal) * 0.04)
                      : 0),
                )}
              </span>
            }
          />
        </dl>
        <p className="text-label-md text-on-surface-variant mt-3 flex items-center gap-1.5">
          <Clock className="size-3.5" />
          Realizado el{" "}
          {new Date(order.created_at).toLocaleString("es-AR", {
            dateStyle: "short",
            timeStyle: "short",
          })}
        </p>
        <p className="text-label-md text-on-surface-variant flex items-center gap-1.5">
          Pago: {order.payment_method === "cash" ? "Efectivo" : "Mercado Pago"}
          {order.cash_change_for
            ? ` (cambio para ${formatARS(Number(order.cash_change_for))})`
            : ""}
        </p>
      </section>

      <section className="bg-surface-container-lowest rounded-2xl p-5 shadow-card">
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

type OrderWithRider = {
  status: string;
  rider?: {
    vehicle_type?: string | null;
    vehicle_plate?: string | null;
    rating_avg?: number | null;
    user?: {
      full_name?: string | null;
      avatar_url?: string | null;
    } | { full_name?: string | null; avatar_url?: string | null }[] | null;
  } | { vehicle_type?: string | null; [key: string]: unknown }[] | null;
};

const VEHICLE_LABEL: Record<string, string> = {
  moto: "Moto",
  auto: "Auto",
  bicicleta: "Bicicleta",
  a_pie: "A pie",
};

const RIDER_VISIBLE_STATUSES = new Set([
  "awaiting_rider",
  "picked_up",
  "in_transit",
  "delivered",
]);

function RiderCard({ order }: { order: OrderWithRider }) {
  if (!RIDER_VISIBLE_STATUSES.has(order.status)) return null;
  const rider = Array.isArray(order.rider) ? order.rider[0] : order.rider;
  if (!rider) {
    return (
      <section className="bg-surface-container-lowest rounded-2xl p-5 shadow-card mb-4 flex items-center gap-3">
        <div className="size-12 rounded-full bg-surface-container-high flex items-center justify-center text-on-surface-variant text-xl">
          <Bike className="size-5" />
        </div>
        <div>
          <p className="text-body-md font-semibold">Buscando un rider</p>
          <p className="text-body-sm text-on-surface-variant">
            En unos minutos te asignamos quién retira el pedido.
          </p>
        </div>
      </section>
    );
  }
  const user = Array.isArray(rider.user) ? rider.user[0] : rider.user;
  const name = user?.full_name ?? "Tu rider";
  const initial = name.charAt(0).toUpperCase();
  const vehicleLabel = rider.vehicle_type ? VEHICLE_LABEL[rider.vehicle_type] : null;
  return (
    <section className="bg-surface-container-lowest rounded-2xl p-5 shadow-card mb-4 flex items-center gap-3">
      {user?.avatar_url ? (
        <div className="relative size-12 rounded-full overflow-hidden bg-surface-container-high">
          <Image
            src={user.avatar_url}
            alt={name}
            fill
            sizes="48px"
            className="object-cover"
          />
        </div>
      ) : (
        <div className="size-12 rounded-full bg-primary-container/30 text-primary flex items-center justify-center text-headline-md font-bold">
          {initial}
        </div>
      )}
      <div className="flex-1 min-w-0">
        <p className="text-body-md font-semibold">{name}</p>
        <p className="text-body-sm text-on-surface-variant">
          {vehicleLabel ?? "Rider"}
          {rider.vehicle_plate ? ` · ${rider.vehicle_plate}` : ""}
          {rider.rating_avg
            ? ` · ⭐ ${Number(rider.rating_avg).toFixed(1)}`
            : ""}
        </p>
      </div>
    </section>
  );
}

function Row({ label, value }: { label: React.ReactNode; value: React.ReactNode }) {
  return (
    <div className="flex justify-between items-center">
      <dt className="text-on-surface-variant">{label}</dt>
      <dd>{value}</dd>
    </div>
  );
}

const TIMELINE_STEPS: { key: string; label: string; matches: string[] }[] = [
  { key: "received", label: "Recibido", matches: ["pending_payment", "pending_business"] },
  { key: "preparing", label: "Preparando", matches: ["preparing"] },
  { key: "ready", label: "Listo", matches: ["ready_for_pickup", "awaiting_rider"] },
  { key: "in_transit", label: "En camino", matches: ["picked_up", "in_transit"] },
  { key: "delivered", label: "Entregado", matches: ["delivered"] },
];

function OrderTimeline({ status }: { status: string }) {
  if (status === "cancelled" || status === "rejected_by_business") return null;
  const activeIdx = TIMELINE_STEPS.findIndex((s) => s.matches.includes(status));
  return (
    <ol className="flex items-center justify-between">
      {TIMELINE_STEPS.map((step, i) => {
        const done = activeIdx > i;
        const active = activeIdx === i;
        return (
          <li key={step.key} className="flex-1 flex flex-col items-center relative">
            {i > 0 && (
              <div
                className={
                  "absolute right-1/2 top-3 h-0.5 w-full -z-0 " +
                  (done || active
                    ? "bg-primary"
                    : "bg-outline-variant/60")
                }
              />
            )}
            <div
              className={
                "relative z-10 size-6 rounded-full flex items-center justify-center text-[10px] font-bold " +
                (done
                  ? "bg-primary text-on-primary"
                  : active
                  ? "bg-primary text-on-primary ring-4 ring-primary/20"
                  : "bg-surface-container-high text-on-surface-variant")
              }
            >
              {done ? "✓" : i + 1}
            </div>
            <span
              className={
                "mt-1.5 text-xs text-center " +
                (active
                  ? "text-primary font-bold"
                  : done
                  ? "text-on-surface"
                  : "text-on-surface-variant")
              }
            >
              {step.label}
            </span>
          </li>
        );
      })}
    </ol>
  );
}
