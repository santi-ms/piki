import Link from "next/link";
import Image from "next/image";
import { notFound, redirect } from "next/navigation";
import {
  ArrowLeft,
  Bike,
  Clock,
  MapPin,
  MessageCircle,
  Star,
} from "@/components/icons";
import { getBusinessCoords, getMyOrder, getMyOrderRating } from "@/lib/queries";
import { getCurrentUser } from "@/lib/supabase/auth";
import { optionsLabel } from "@/lib/order-options";
import {
  distanceKm as haversineKm,
  formatARS,
  formatDateTimeAR,
  mpServiceFee,
} from "@/lib/utils";
import { OrderChat } from "@/components/order-chat";
import { OrderRouteMap } from "@/components/order-route-map";
import { ProductImagePlaceholder } from "@/components/product-image-placeholder";
import { OrdersWatcher } from "@/components/realtime/orders-watcher";
import {
  CustomerCancelMenu,
  MpPaymentBanner,
  NewOrderBanner,
  RatingSection,
  RepeatOrderButton,
  TrackingHero,
} from "./_client";
import { OrderClosedNotice } from "./_closed-notice";
import { OrderHistory } from "./_history";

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
  // Sin sesión (p. ej. el refresh token vencido justo al volver de MP), la
  // consulta de "mi pedido" nunca va a encontrar nada — no es que el pedido
  // no exista, es que no sabemos quién sos. Mandamos a login en vez de 404.
  if (!me) redirect(`/iniciar-sesion?next=/pedidos/${id}${pago ? `?pago=${pago}` : ""}`);
  if (!order) notFound();

  const addr = (order.delivery_address_snapshot ?? {}) as Record<
    string,
    string | number | null
  >;

  const business = Array.isArray(order.business)
    ? order.business[0]
    : order.business;
  const isTerminal = order.status === "delivered" || order.status === "cancelled";

  // Nombre del rider (si ya hay uno asignado) para el titular personalizado.
  const riderRel = (Array.isArray(order.rider) ? order.rider[0] : order.rider) as
    | {
        user?:
          | { full_name?: string | null }
          | { full_name?: string | null }[]
          | null;
      }
    | null
    | undefined;
  const riderUser = Array.isArray(riderRel?.user)
    ? riderRel?.user[0]
    : riderRel?.user;
  const riderName = riderUser?.full_name ?? null;

  // Mapa de recorrido: comercio → domicilio. Sólo se pide la ubicación del
  // comercio si el pedido sigue vivo y la dirección tiene punto marcado.
  const addrLat = typeof addr.lat === "number" ? addr.lat : null;
  const addrLng = typeof addr.lng === "number" ? addr.lng : null;
  const isClosed =
    order.status === "cancelled" || order.status === "rejected_by_business";
  const businessCoords =
    !isClosed && business?.id && addrLat !== null && addrLng !== null
      ? await getBusinessCoords(business.id)
      : null;
  // distance_km es la distancia con la que se cotizó el envío; si el pedido
  // es viejo y no la tiene, la estimamos de los dos puntos del mapa.
  const routeDistanceKm = order.distance_km
    ? Number(order.distance_km)
    : businessCoords && addrLat !== null && addrLng !== null
      ? haversineKm(businessCoords, { lat: addrLat, lng: addrLng })
      : null;
  const showRouteMap =
    businessCoords !== null && addrLat !== null && addrLng !== null;
  // Al lado de un mapa la calle dice más que el apodo de la dirección
  // ("Casa"), pero si el pedido viejo no tiene calle guardada usamos el apodo.
  const addrStreet = [addr.street, addr.number].filter(Boolean).join(" ").trim();
  const routeAddressLabel =
    addrStreet || (typeof addr.label === "string" ? addr.label : null);

  return (
    <div className="max-w-2xl mx-auto px-4 md:px-6 pt-safe-5 pb-10">
      <div className="flex items-center gap-3 mb-4 animate-fade-up">
        <Link
          href="/pedidos"
          className="size-10 rounded-full bg-surface-container flex items-center justify-center shrink-0"
          aria-label="Volver"
        >
          <ArrowLeft className="size-5 text-on-surface" />
        </Link>
        <p className="flex-1 min-w-0">
          <span className="block text-body-sm font-bold text-on-surface truncate">
            Pedido #{order.order_number}
          </span>
          {business?.name && (
            <span className="text-label-md text-primary font-semibold truncate block">
              {business.name}
            </span>
          )}
        </p>
        <CustomerCancelMenu orderId={order.id} status={order.status as string} />
      </div>

      <OrdersWatcher channel={`order:${order.id}`} filter={`id=eq.${order.id}`} />

      <NewOrderBanner
        show={Boolean(nuevo)}
        orderId={order.id}
        total={Number(order.total)}
      />
      <MpPaymentBanner pago={pago} />

      <OrderClosedNotice
        status={order.status as string}
        reason={order.rejection_reason}
        paymentMethod={order.payment_method}
        paymentStatus={order.payment_status}
        businessName={business?.name ?? null}
        businessSlug={business?.slug ?? null}
      />

      <TrackingHero
        status={order.status as string}
        createdAt={order.created_at}
        acceptedAt={order.accepted_at}
        prepTimeMinutes={business?.avg_prep_time_minutes ?? null}
        distanceKm={order.distance_km ? Number(order.distance_km) : null}
        extraPrepMinutes={order.extra_prep_minutes ?? 0}
        riderName={riderName}
        businessName={business?.name ?? null}
        externalDelivery={Boolean(order.external_delivery)}
        showProgress={!showRouteMap}
      />

      {showRouteMap && businessCoords ? (
        <OrderRouteMap
          business={{
            name: business?.name ?? null,
            lat: businessCoords.lat,
            lng: businessCoords.lng,
          }}
          address={{
            label: routeAddressLabel,
            lat: addrLat,
            lng: addrLng,
          }}
          distanceKm={routeDistanceKm}
          status={order.status as string}
          externalDelivery={Boolean(order.external_delivery)}
        />
      ) : null}

      <RiderCard
        order={{ ...order, business_name: business?.name ?? null }}
        chatHref={
          me && order.status !== "cancelled" ? "#order-chat" : undefined
        }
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
              {formatDateTimeAR(order.scheduled_for, {
                dateStyle: "full",
                timeStyle: "short",
              })}
            </p>
          </div>
        </section>
      ) : null}

      {me && order.status !== "cancelled" ? (
        <div id="order-chat" className="scroll-mt-4">
          <OrderChat
            orderId={order.id}
            meId={me.id}
            counterpartName={business?.name ?? "el comercio"}
          />
        </div>
      ) : null}

      {/* Aviso de envío (solo pedidos MP no entregados/cancelados). Quién
          cobra depende de si lo lleva un rider de Piki o el comercio. */}
      {order.payment_method === "mercadopago" &&
        order.status !== "delivered" &&
        order.status !== "cancelled" &&
        Number(order.delivery_fee ?? 0) > 0 && (
          <section className="bg-tertiary-container/20 border border-tertiary/30 rounded-2xl p-4 mb-4 flex items-start gap-3">
            <Bike className="size-5 text-tertiary shrink-0 mt-0.5" />
            <div>
              <p className="text-body-md font-semibold text-on-surface">
                {order.external_delivery
                  ? "Pagá el envío cuando te lo entreguen"
                  : "Pagá el envío al rider"}
              </p>
              <p className="text-body-sm text-on-surface-variant mt-0.5">
                El costo de envío es{" "}
                <span className="font-semibold text-on-surface">
                  {formatARS(Number(order.delivery_fee))}
                </span>
                . Podés pagarlo por transferencia o efectivo cuando{" "}
                {order.external_delivery
                  ? "el repartidor llegue"
                  : "el rider llegue"}{" "}
                con tu pedido.
              </p>
            </div>
          </section>
        )}

      <OrderHistory
        createdAt={order.created_at}
        acceptedAt={order.accepted_at}
        readyAt={order.ready_at}
        pickedUpAt={order.picked_up_at}
        deliveredAt={order.delivered_at}
        cancelledAt={order.cancelled_at}
        riderArrivedAt={order.rider_arrived_at_business_at}
        status={order.status as string}
        externalDelivery={Boolean(order.external_delivery)}
      />

      <section className="bg-surface-container-lowest rounded-2xl p-5 shadow-card mb-4 animate-slide-up" style={{ animationDelay: "160ms" }}>
        <h2 className="text-body-md font-bold text-on-surface mb-3">Productos</h2>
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
                {optionsLabel(it.selected_options) && (
                  <p className="text-body-sm text-on-surface-variant line-clamp-2">
                    {optionsLabel(it.selected_options)}
                  </p>
                )}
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

      <section className="bg-surface-container-lowest rounded-2xl p-5 shadow-card mb-4 animate-slide-up" style={{ animationDelay: "220ms" }}>
        <h2 className="text-body-md font-bold text-on-surface mb-3">Resumen</h2>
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
          <Row
            label={
              <span className="text-on-surface-variant">
                Cargo de servicio
              </span>
            }
            value={formatARS(mpServiceFee(Number(order.subtotal)))}
          />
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
                      ? mpServiceFee(Number(order.subtotal))
                      : 0),
                )}
              </span>
            }
          />
        </dl>
        <p className="text-label-md text-on-surface-variant mt-3 flex items-center gap-1.5">
          <Clock className="size-3.5" />
          Realizado el{" "}
          {formatDateTimeAR(order.created_at, {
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

      <section className="bg-surface-container-lowest rounded-2xl p-5 shadow-card animate-slide-up" style={{ animationDelay: "280ms" }}>
        <h2 className="text-body-md font-bold text-on-surface mb-3 flex items-center gap-2">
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
  external_delivery?: boolean | null;
  external_delivery_name?: string | null;
  business_name?: string | null;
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

// Ventana en la que mostramos el placeholder "Buscando un rider" si todavía
// no hay ninguno asignado. rider_claim_order NO cambia order.status al
// asignar — un rider puede estar asignado desde "preparing" en adelante —
// así que la tarjeta con los datos reales del rider se muestra apenas
// `rider` está presente, sin importar el status.
const RIDER_SEARCHING_STATUSES = new Set(["ready_for_pickup", "awaiting_rider"]);

function RiderCard({
  order,
  chatHref,
}: {
  order: OrderWithRider;
  chatHref?: string;
}) {
  const rider = Array.isArray(order.rider) ? order.rider[0] : order.rider;

  // El comercio despachó con su propia gente. No mostramos "Buscando un rider"
  // ni una tarjeta vacía: el cliente tiene que saber que su pedido ya tiene
  // quién se lo lleve, aunque no sea alguien de Piki.
  if (order.external_delivery) {
    const who = order.external_delivery_name?.trim();
    return (
      <section className="bg-surface-container-lowest rounded-2xl p-5 shadow-card mb-4 flex items-center gap-4">
        <div className="size-12 rounded-full bg-tertiary-container/40 text-tertiary flex items-center justify-center shrink-0">
          <Bike className="size-5" />
        </div>
        <div className="min-w-0">
          <p className="text-body-md font-semibold">
            {who
              ? `${who} te lleva el pedido`
              : order.business_name
                ? `Lo lleva un repartidor de ${order.business_name}`
                : "Lo lleva un repartidor del comercio"}
          </p>
          <p className="text-body-sm text-on-surface-variant">
            Esta entrega la hace el comercio con su propio repartidor.
          </p>
        </div>
      </section>
    );
  }

  if (!rider && !RIDER_SEARCHING_STATUSES.has(order.status)) return null;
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
  const meta = [vehicleLabel ?? "Rider", rider.vehicle_plate]
    .filter(Boolean)
    .join(" · ");
  return (
    <section className="bg-surface-container-lowest rounded-2xl p-4 shadow-card mb-4 flex items-center gap-4">
      {user?.avatar_url ? (
        <div className="relative size-14 rounded-full overflow-hidden bg-surface-container-high border-2 border-surface-container-lowest shadow-sm shrink-0">
          <Image
            src={user.avatar_url}
            alt={name}
            fill
            sizes="56px"
            className="object-cover"
          />
        </div>
      ) : (
        <div className="size-14 rounded-full bg-primary-container/30 text-primary flex items-center justify-center text-headline-md font-bold shrink-0">
          {initial}
        </div>
      )}
      <div className="flex-1 min-w-0">
        <p className="text-headline-md font-semibold leading-tight truncate">
          {name}
        </p>
        <p className="text-body-sm text-on-surface-variant flex items-center gap-1.5 mt-0.5">
          {rider.rating_avg ? (
            <span className="flex items-center gap-1 text-on-surface font-semibold">
              <Star className="size-3.5 fill-primary text-primary" />
              {Number(rider.rating_avg).toFixed(1)}
            </span>
          ) : null}
          {meta ? <span className="truncate">{meta}</span> : null}
        </p>
      </div>
      {chatHref ? (
        <a
          href={chatHref}
          aria-label={`Enviar mensaje a ${name}`}
          className="size-12 rounded-full bg-surface-container hover:bg-surface-container-high flex items-center justify-center text-on-surface shrink-0"
        >
          <MessageCircle className="size-5" />
        </a>
      ) : null}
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

