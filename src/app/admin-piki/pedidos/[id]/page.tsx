import Link from "next/link";
import { notFound } from "next/navigation";
import { getAdminClient } from "@/lib/supabase/admin";
import { Clock } from "@/components/icons";
import { optionsLabel } from "@/lib/order-options";
import {
  externalRiderDropoff,
  formatARS,
  formatDateTimeAR,
  mpServiceFee,
  orderMargin,
  orderTotalCharged,
} from "@/lib/utils";
import { ExternalDeliveryToggle } from "./external-delivery-toggle";
import { AdminOrderActions } from "./admin-order-actions";

const STATUS_LABEL: Record<string, string> = {
  pending_payment: "Pago pendiente",
  pending_business: "Pendiente comercio",
  preparing: "Preparando",
  ready_for_pickup: "Listo",
  awaiting_rider: "Buscando rider",
  picked_up: "Retirado",
  in_transit: "En camino",
  delivered: "Entregado",
  cancelled: "Cancelado",
  rejected_by_business: "Rechazado",
};

const STATUS_BADGE: Record<string, string> = {
  pending_payment: "bg-surface-container-high text-on-surface-variant",
  pending_business: "bg-error-container text-on-error-container",
  preparing: "bg-tertiary-container/30 text-on-tertiary-container",
  ready_for_pickup: "bg-tertiary-container/30 text-on-tertiary-container",
  awaiting_rider: "bg-secondary-container/30 text-on-secondary-container",
  picked_up: "bg-tertiary-container/30 text-on-tertiary-container",
  in_transit: "bg-tertiary-container/30 text-on-tertiary-container",
  delivered: "bg-success-container text-on-success-container",
  cancelled: "bg-surface-container-high text-on-surface-variant",
  rejected_by_business: "bg-error-container text-on-error-container",
};

const VEHICLE_LABEL: Record<string, string> = {
  moto: "Moto",
  auto: "Auto",
  bicicleta: "Bicicleta",
  a_pie: "A pie",
};

const HISTORY_FIELDS: { key: string; label: string }[] = [
  { key: "created_at", label: "Pedido creado" },
  { key: "accepted_at", label: "Aceptado por el comercio" },
  { key: "ready_at", label: "Listo para retirar" },
  { key: "rider_arrived_at_business_at", label: "Rider llegó al comercio" },
  { key: "picked_up_at", label: "Rider retiró el pedido" },
  { key: "delivered_at", label: "Entregado" },
  { key: "cancelled_at", label: "Cancelado" },
];

export default async function AdminPikiOrderDetail(props: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await props.params;
  const supabase = getAdminClient();

  const { data: o, error } = await supabase
    .from("orders")
    .select(
      `id, order_number, status, payment_method, payment_status,
       subtotal, delivery_fee, total, discount, distance_km,
       cash_service_fee, commission_amount, markup_amount, business_payout,
       rider_payout_delivery_fee, discount_by_business,
       created_at, is_scheduled, scheduled_for,
       accepted_at, ready_at, rider_arrived_at_business_at,
       picked_up_at, delivered_at, cancelled_at, rejection_reason,
       rejected_by_name,
       customer_notes, customer_phone, cash_change_for, delivery_address_snapshot,
       mercadopago_payment_id, mp_preference_id,
       refund_failed_at, refund_failure_reason,
       external_delivery, external_delivery_note, external_delivery_cost,
       external_delivery_name, external_delivery_phone, external_delivery_by,
       customer:profiles!orders_customer_id_fkey(id, full_name, phone),
       business:businesses(id, name, slug, phone),
       rider:riders(id, vehicle_type, vehicle_plate, rating_avg,
         user:profiles!riders_user_id_fkey(id, full_name, phone)),
       items:order_items(id, product_name, quantity, unit_price, subtotal, selected_options)`,
    )
    .eq("id", id)
    .maybeSingle();

  if (error || !o) notFound();

  const customer = Array.isArray(o.customer) ? o.customer[0] : o.customer;
  const business = Array.isArray(o.business) ? o.business[0] : o.business;
  const rider = Array.isArray(o.rider) ? o.rider[0] : o.rider;
  const riderUser = rider
    ? Array.isArray(rider.user)
      ? rider.user[0]
      : rider.user
    : null;
  const addr = (o.delivery_address_snapshot ?? {}) as Record<
    string,
    string | number | null
  >;
  // Cargo de servicio (5% del subtotal) — en MP va a Piki, en efectivo al
  // rider. orders.total ya incluye el de efectivo; el de MP se suma al mostrar.
  const serviceFee = mpServiceFee(Number(o.subtotal));
  const displayTotal = orderTotalCharged(o);
  const margin = orderMargin(o);

  return (
    <div className="space-y-6">
      <header className="flex items-baseline justify-between">
        <div>
          <h1 className="text-headline-lg font-bold">
            Pedido #{o.order_number}
          </h1>
          <p className="text-body-sm text-on-surface-variant">
            {formatDateTimeAR(o.created_at, {
              dateStyle: "short",
              timeStyle: "short",
            })}
          </p>
          {/* Sin esto, un pedido programado se lee como uno atrasado: entró
              hace horas y sigue sin salir. El panel del comercio ya lo
              mostraba; éste no, y es el que se mira cuando algo parece
              trabado. */}
          {o.is_scheduled && o.scheduled_for ? (
            <p className="mt-1 inline-flex items-center gap-1.5 text-label-md font-semibold px-2.5 py-1 rounded-full bg-tertiary-container/40 text-on-tertiary-container">
              <Clock className="size-3.5" />
              Programado para{" "}
              {formatDateTimeAR(o.scheduled_for, {
                dateStyle: "short",
                timeStyle: "short",
              })}
            </p>
          ) : null}
        </div>
        <Link
          href="/admin-piki/pedidos"
          className="text-body-sm text-on-surface-variant hover:text-on-surface"
        >
          ← Volver
        </Link>
      </header>

      <span
        className={`inline-block text-label-md font-semibold px-3 py-1 rounded-full ${
          STATUS_BADGE[o.status] ?? "bg-surface-container-high"
        }`}
      >
        {STATUS_LABEL[o.status] ?? o.status}
      </span>

      <AdminOrderActions
        orderId={o.id}
        status={o.status as string}
        hasRider={Boolean(rider)}
      />

      {o.rejection_reason || o.rejected_by_name ? (
        <p className="text-body-sm bg-error-container text-on-error-container rounded-2xl p-4">
          {/* Sin nombre no se afirma quién: puede ser el sweep o un rechazo
              anterior a que existiera la columna. */}
          <span className="font-semibold">
            {o.rejected_by_name ? `Lo rechazó ${o.rejected_by_name} · ` : "Motivo: "}
          </span>
          {o.rejection_reason ?? "sin motivo anotado"}
        </p>
      ) : null}

      {o.refund_failed_at ? (
        <p className="text-body-sm bg-error-container text-on-error-container rounded-2xl p-4">
          <span className="font-semibold">Reembolso falló</span> (
          {formatDateTimeAR(o.refund_failed_at, { dateStyle: "short", timeStyle: "short" })}
          ): {o.refund_failure_reason ?? "sin detalle"} — ver{" "}
          <Link href="/admin-piki/reembolsos" className="underline">
            /admin-piki/reembolsos
          </Link>
          .
        </p>
      ) : null}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {/* Comercio */}
        <section className="bg-surface-container-lowest rounded-2xl p-5 shadow-card">
          <h2 className="text-headline-md font-semibold mb-1">Comercio</h2>
          {business?.slug ? (
            <Link
              href={`/admin/${business.slug}`}
              className="text-body-md font-semibold text-primary hover:underline"
            >
              {business.name}
            </Link>
          ) : (
            <p className="text-body-md font-semibold">{business?.name ?? "—"}</p>
          )}
          {business?.phone ? (
            <p className="text-body-sm text-on-surface-variant">{business.phone}</p>
          ) : null}
        </section>

        {/* Cliente */}
        <section className="bg-surface-container-lowest rounded-2xl p-5 shadow-card">
          <h2 className="text-headline-md font-semibold mb-1">Cliente</h2>
          <p className="text-body-md font-semibold">
            {customer?.full_name ?? "Cliente"}
          </p>
          {o.customer_phone ?? customer?.phone ? (
            <p className="text-body-sm text-on-surface-variant">
              {o.customer_phone ?? customer?.phone}
            </p>
          ) : null}
        </section>

        {/* Rider */}
        <section className="bg-surface-container-lowest rounded-2xl p-5 shadow-card">
          <h2 className="text-headline-md font-semibold mb-1">Rider</h2>
          {rider ? (
            <>
              <p className="text-body-md font-semibold">
                {riderUser?.full_name ?? "Rider"}
              </p>
              {riderUser?.phone ? (
                <p className="text-body-sm text-on-surface-variant">{riderUser.phone}</p>
              ) : null}
              <p className="text-body-sm text-on-surface-variant">
                {[
                  rider.vehicle_type ? VEHICLE_LABEL[rider.vehicle_type] ?? rider.vehicle_type : null,
                  rider.vehicle_plate,
                  rider.rating_avg ? `★ ${Number(rider.rating_avg).toFixed(1)}` : null,
                ]
                  .filter(Boolean)
                  .join(" · ")}
              </p>
            </>
          ) : o.external_delivery ? (
            <>
              <p className="text-body-sm text-on-surface-variant">
                Sin rider de la app — entrega tercerizada.
              </p>
              {/* La instrucción para pasarle al repartidor, ya calculada. Paga
                  en el local al retirar y cobra el total al cliente: si deja
                  (total − su envío), se autofinancia y no hay que transferirle
                  ninguna diferencia después. El envío que paga el cliente y lo
                  que cobra el repartidor son números distintos, y hacer esta
                  cuenta a mano en pleno servicio era donde se enredaba todo. */}
              {o.payment_method === "cash" && (
                <div className="mt-3 bg-tertiary-container/30 rounded-xl px-4 py-3 text-body-sm">
                  {o.external_delivery_by === "piki" ? (
                    /* El repartidor que conseguimos nosotros cobra recién al
                       terminar el viaje, así que al retirar no tiene con qué
                       descontarse: deja el total y le pagamos por afuera. */
                    <>
                      <p>
                        Decile que le deje al local{" "}
                        <strong>{formatARS(externalRiderDropoff(o))}</strong> y
                        que le cobre{" "}
                        <strong>{formatARS(Number(o.total))}</strong> al cliente.
                      </p>
                      <p className="text-on-surface-variant mt-1">
                        {o.external_delivery_cost != null &&
                        Number(o.external_delivery_cost) > 0 ? (
                          <>
                            Le pagás vos sus{" "}
                            {formatARS(Number(o.external_delivery_cost))} por
                            afuera. El comercio te queda debiendo el resto.
                          </>
                        ) : (
                          <>
                            Le pagás vos por afuera. Cuando sepas cuánto te
                            cobró, cargalo acá para que la ganancia del pedido
                            salga bien.
                          </>
                        )}
                      </p>
                    </>
                  ) : o.external_delivery_cost != null ? (
                    <>
                      <p>
                        Decile que le deje al local{" "}
                        <strong>{formatARS(externalRiderDropoff(o))}</strong> y
                        que le cobre{" "}
                        <strong>{formatARS(Number(o.total))}</strong> al cliente.
                      </p>
                      <p className="text-on-surface-variant mt-1">
                        Se queda con sus{" "}
                        {formatARS(Number(o.external_delivery_cost))} de la
                        diferencia — no le transfieras nada aparte.
                      </p>
                    </>
                  ) : (
                    <p className="text-on-surface-variant">
                      Cargá cuánto cobra el repartidor y acá te digo cuánto
                      tiene que dejarle al local.
                    </p>
                  )}
                </div>
              )}
            </>
          ) : (
            <p className="text-body-sm text-on-surface-variant">
              Todavía no se asignó ningún rider.
            </p>
          )}
          <ExternalDeliveryToggle
            orderId={o.id}
            status={o.status as string}
            initialExternal={Boolean(o.external_delivery)}
            initialName={o.external_delivery_name ?? null}
            initialPhone={o.external_delivery_phone ?? null}
            initialNote={o.external_delivery_note ?? null}
            initialCost={
              o.external_delivery_cost != null
                ? Number(o.external_delivery_cost)
                : null
            }
          />
        </section>

        {/* Pago */}
        <section className="bg-surface-container-lowest rounded-2xl p-5 shadow-card">
          <h2 className="text-headline-md font-semibold mb-1">Pago</h2>
          <p className="text-body-md font-semibold">
            {o.payment_method === "cash" ? "Efectivo" : "Mercado Pago"} ·{" "}
            {o.payment_status}
          </p>
          {o.cash_change_for ? (
            <p className="text-body-sm text-on-surface-variant">
              Cambio para {formatARS(Number(o.cash_change_for))}
            </p>
          ) : null}
          {o.mercadopago_payment_id ? (
            <p className="text-label-md text-on-surface-variant break-all">
              payment_id: {o.mercadopago_payment_id}
            </p>
          ) : null}
        </section>
      </div>

      {/* Productos + totales */}
      <section className="bg-surface-container-lowest rounded-2xl p-5 shadow-card">
        <h2 className="text-headline-md font-semibold mb-3">Productos</h2>
        <ul className="space-y-2 mb-3">
          {o.items?.map((it) => (
            <li key={it.id} className="flex justify-between text-body-md">
              <span className="min-w-0">
                <span className="font-bold text-primary mr-2">×{it.quantity}</span>
                {it.product_name}
                {optionsLabel(it.selected_options) && (
                  <span className="block text-body-sm text-on-surface-variant ml-7">
                    {optionsLabel(it.selected_options)}
                  </span>
                )}
              </span>
              <span className="font-semibold shrink-0">{formatARS(Number(it.subtotal))}</span>
            </li>
          ))}
        </ul>
        <div className="border-t border-outline-variant/40 pt-3 space-y-1 text-body-sm">
          <Row label="Subtotal" value={formatARS(Number(o.subtotal))} />
          {Number(o.discount ?? 0) > 0 && (
            <Row label="Descuento" value={`-${formatARS(Number(o.discount))}`} />
          )}
          <Row
            label={`Envío${o.distance_km ? ` (${Number(o.distance_km).toFixed(1)} km)` : ""}`}
            value={formatARS(Number(o.delivery_fee))}
          />
          {serviceFee > 0 && (
            <Row label="Cargo de servicio" value={formatARS(serviceFee)} />
          )}
          <Row label="Total" bold value={formatARS(displayTotal)} />
        </div>
      </section>

      {/* Lo que gana Piki con este pedido. Antes había que sacarlo a mano: la
          pantalla mostraba lo que paga el cliente y la comisión, que es menos
          de la mitad de la ganancia real. Con el envío externo puede dar
          negativo, y eso es justo lo que hay que poder ver. */}
      <section className="bg-surface-container-lowest rounded-2xl p-5 shadow-card">
        <h2 className="text-headline-md font-semibold mb-3">Tu ganancia</h2>
        <div className="space-y-1 text-body-sm">
          <Row label="Comisión" value={formatARS(margin.commission)} />
          {margin.markup > 0 && (
            <Row label="Recargo en precios (0%)" value={formatARS(margin.markup)} />
          )}
          <Row label="Cargo de servicio" value={formatARS(margin.serviceFee)} />
          <Row label="Envío cobrado" value={formatARS(margin.deliveryFee)} />
          {margin.discount > 0 && (
            <Row
              label="Cupón (lo ponés vos)"
              value={`−${formatARS(margin.discount)}`}
            />
          )}
          <Row
            label="Pago al repartidor"
            value={`−${formatARS(margin.riderCost)}`}
          />
          <div className="border-t border-outline-variant/40 pt-2 mt-2">
            <div className="flex justify-between text-body-md">
              <span className="font-semibold">Te queda</span>
              <span
                className={`font-bold ${
                  margin.net < 0 ? "text-error" : "text-success"
                }`}
              >
                {formatARS(margin.net)}
              </span>
            </div>
          </div>
        </div>
        {margin.net < 0 && (
          <p className="text-label-md text-on-error-container bg-error-container rounded-lg px-3 py-2 mt-3">
            Este pedido te costó plata: el repartidor salió más caro que lo que
            dejó el pedido.
          </p>
        )}
        {o.payment_method === "cash" && o.external_delivery && (
          <p className="text-label-md text-on-surface-variant mt-3">
            En efectivo, esta cuenta usa el costo del repartidor que cargaste
            arriba. Si le pagaste algo aparte, no está contemplado acá.
          </p>
        )}
      </section>

      {/* Entrega */}
      <section className="bg-surface-container-lowest rounded-2xl p-5 shadow-card">
        <h2 className="text-headline-md font-semibold mb-1">Entrega</h2>
        <p className="text-body-md font-semibold">{addr.label as string}</p>
        <p className="text-body-sm text-on-surface-variant">
          {addr.street} {addr.number ?? ""}
          {addr.apartment ? `, dto ${addr.apartment}` : ""}
          {addr.neighborhood ? ` · ${addr.neighborhood}` : ""}
        </p>
        {addr.reference ? (
          <p className="text-label-md text-on-surface-variant mt-1">{addr.reference}</p>
        ) : null}
        {o.customer_notes ? (
          <p className="text-body-sm mt-3 bg-surface-container-low rounded-lg p-3">
            <span className="font-semibold">Aclaraciones:</span> {o.customer_notes}
          </p>
        ) : null}
      </section>

      {/* Historial */}
      <section className="bg-surface-container-lowest rounded-2xl p-5 shadow-card">
        <h2 className="text-headline-md font-semibold mb-3">Historial</h2>
        <ul className="space-y-1.5">
          {HISTORY_FIELDS.map(({ key, label }) => {
            const value = (o as Record<string, unknown>)[key] as string | null;
            if (!value) return null;
            return (
              <li key={key} className="flex justify-between text-body-sm">
                <span className="text-on-surface-variant">{label}</span>
                <span className="font-semibold">
                  {formatDateTimeAR(value, { dateStyle: "short", timeStyle: "short" })}
                </span>
              </li>
            );
          })}
        </ul>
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
    <div className={`flex justify-between ${bold ? "text-body-md font-bold pt-1" : ""}`}>
      <span className={bold ? "" : "text-on-surface-variant"}>{label}</span>
      <span className={bold ? "text-primary" : ""}>{value}</span>
    </div>
  );
}
