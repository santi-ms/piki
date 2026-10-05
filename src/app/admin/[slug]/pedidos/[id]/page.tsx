import Link from "next/link";
import { orderCode } from "@/lib/order-code";
import { notFound } from "next/navigation";
import { ArrowLeft, MapPin, Bike, Wallet } from "@/components/icons";
import {
  getMyBusinessBySlug,
  getBusinessOrderById,
  getRolEnComercio,
} from "@/lib/owner-queries";
import { getCurrentUser } from "@/lib/supabase/auth";
import { optionsLabel } from "@/lib/order-options";
import {
  businessCashDebt,
  externalRiderDropoff,
  formatARS,
  formatDateTimeAR,
  mpServiceFee,
  orderTotalCharged,
} from "@/lib/utils";
import { OwnerActions } from "../../../_components/owner-actions";
import { ExternalCostEditor } from "../../../_components/external-cost-editor";
import { PendingOrderBanner } from "../../../_components/pending-order-banner";
import { OrdersWatcher } from "@/components/realtime/orders-watcher";
import { OrderChat } from "@/components/order-chat";
import { ComandaPrintButton } from "@/components/comanda/comanda-print-button";

export default async function AdminOrderDetail(props: {
  params: Promise<{ slug: string; id: string }>;
}) {
  const { slug, id } = await props.params;
  const business = await getMyBusinessBySlug(slug);
  if (!business) notFound();
  const [order, me, rol] = await Promise.all([
    getBusinessOrderById(business.id, id),
    getCurrentUser(),
    getRolEnComercio(business.id),
  ]);
  if (!order) notFound();
  // Esta pantalla la usa el empleado sí o sí —es donde acepta y despacha— así
  // que no la puede cerrar soloDueno(). Lo que se le esconde son los bloques
  // de plata del dueño, uno por uno.
  const esDueno = rol !== "staff";

  const addr = (order.delivery_address_snapshot ?? {}) as Record<
    string,
    string | number | null
  >;

  const riderRel = Array.isArray(order.rider) ? order.rider[0] : order.rider;
  const riderUser = riderRel
    ? Array.isArray(riderRel.user)
      ? riderRel.user[0]
      : riderRel.user
    : null;
  const VEHICLE_LABEL: Record<string, string> = {
    moto: "Moto",
    auto: "Auto",
    bicicleta: "Bicicleta",
    a_pie: "A pie",
  };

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
        <div className="flex-1 min-w-0">
          <h1 className="text-headline-lg font-bold">
            Pedido #{orderCode(order.id)}
          </h1>
          <p className="text-body-sm text-on-surface-variant">
            {formatDateTimeAR(order.created_at, {
              dateStyle: "short",
              timeStyle: "short",
            })}
          </p>
        </div>
        <ComandaPrintButton
          businessName={business.name}
          order={{
            ...order,
            customer: Array.isArray(order.customer)
              ? order.customer[0]
              : order.customer,
          }}
        />
      </div>

      {order.status === "pending_business" ? (
        <PendingOrderBanner
          slug={slug}
          orderId={order.id}
          createdAt={order.pending_business_at ?? order.created_at}
          paymentStatus={order.payment_status as string}
          isScheduled={Boolean(order.is_scheduled)}
          scheduledFor={order.scheduled_for ?? null}
        />
      ) : null}

      {/* Quién lo rechazó.
          Rechazar no es gratis: si el pedido estaba pagado con Mercado Pago,
          devuelve la plata. Desde que el mostrador lo puede atender un empleado,
          el dueño necesita poder abrir un pedido perdido y ver quién fue.

          Sin nombre NO se afirma nada. Puede ser una autocancelación del sweep
          —que también deja un motivo escrito— o uno de los rechazos que ya
          estaban en la base antes de que existiera esta columna. Decirle "se
          canceló solo" a un rechazo viejo del propio comercio sería inventar. */}
      {order.status === "rejected_by_business" && (
        <div className="mb-4 rounded-2xl border border-error/30 bg-error-container/20 px-5 py-4">
          {order.rejected_by_name ? (
            <>
              <p className="text-body-md font-bold text-on-surface">
                Lo rechazó {order.rejected_by_name}
              </p>
              <p className="text-body-sm text-on-surface-variant mt-0.5">
                {order.rejection_reason?.trim() || "Sin motivo anotado."}
              </p>
            </>
          ) : (
            <>
              <p className="text-body-md font-bold text-on-surface">
                Pedido rechazado
              </p>
              <p className="text-body-sm text-on-surface-variant mt-0.5">
                {order.rejection_reason?.trim() || "Sin motivo anotado."}
              </p>
            </>
          )}
        </div>
      )}

      <OwnerActions
        slug={slug}
        orderId={order.id}
        status={order.status as string}
        riderAssigned={Boolean(
          order.rider_id ||
            (Array.isArray(order.rider) ? order.rider[0] : order.rider),
        )}
        isExternal={Boolean(order.external_delivery)}
        externalBy={order.external_delivery_by ?? null}
        externalCost={
          order.external_delivery_cost != null
            ? Number(order.external_delivery_cost)
            : null
        }
        externalName={order.external_delivery_name ?? null}
      />

      {order.external_delivery &&
      order.external_delivery_by === "business" &&
      order.status !== "cancelled" &&
      order.status !== "rejected_by_business" ? (
        <ExternalCostEditor
          slug={slug}
          orderId={order.id}
          cost={
            order.external_delivery_cost != null
              ? Number(order.external_delivery_cost)
              : null
          }
          riderName={order.external_delivery_name ?? null}
        />
      ) : null}

      {order.is_scheduled && order.scheduled_for ? (
        <section className="bg-tertiary-container/40 border border-outline-variant/60 rounded-2xl p-4 mb-4">
          <p className="text-label-md text-on-surface-variant">
            Pedido programado
          </p>
          <p className="text-body-md font-bold text-on-surface">
            Entrega para el{" "}
            {formatDateTimeAR(order.scheduled_for, {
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

      {riderRel ? (
        <section className="bg-tertiary-container/20 border border-tertiary/30 rounded-2xl p-5 mb-4 flex items-center gap-3">
          <div className="size-11 rounded-full bg-tertiary-container/40 flex items-center justify-center shrink-0">
            <Bike className="size-5 text-on-tertiary-container" />
          </div>
          <div className="min-w-0">
            <p className="text-label-md text-on-surface-variant">
              Rider asignado — verificá su identidad antes de entregar
            </p>
            <p className="text-body-md font-bold text-on-surface">
              {riderUser?.full_name ?? "Rider"}
              {riderUser?.phone ? ` · ${riderUser.phone}` : ""}
            </p>
            {riderRel.vehicle_type || riderRel.vehicle_plate ? (
              <p className="text-body-sm text-on-surface-variant">
                {[
                  riderRel.vehicle_type ? VEHICLE_LABEL[riderRel.vehicle_type] ?? riderRel.vehicle_type : null,
                  riderRel.vehicle_plate,
                ]
                  .filter(Boolean)
                  .join(" · ")}
              </p>
            ) : null}
          </div>
        </section>
      ) : null}

      <section className="bg-surface-container-lowest rounded-2xl p-5 shadow-card mb-4">
        <h2 className="text-headline-md font-semibold mb-1">Cliente</h2>
        <p className="text-body-md font-semibold">
          {order.customer?.full_name ?? "Cliente"}
        </p>
        {order.customer_phone ?? order.customer?.phone ? (
          <p className="text-body-sm text-on-surface-variant">
            {order.customer_phone ?? order.customer?.phone}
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
              <span className="min-w-0">
                <span className="font-bold text-primary mr-2">
                  ×{it.quantity}
                </span>
                {it.product_name}
                {optionsLabel(it.selected_options) && (
                  <span className="block text-body-sm text-on-surface-variant ml-7">
                    {optionsLabel(it.selected_options)}
                  </span>
                )}
              </span>
              <span className="font-semibold shrink-0">
                {formatARS(Number(it.subtotal))}
              </span>
            </li>
          ))}
        </ul>
        <div className="border-t border-outline-variant/60 mt-3 pt-3 space-y-1 text-body-sm">
          {/* Lo que suman los ítems de arriba, a los precios que cargó el
              comercio. Es lo mismo que order.subtotal salvo en los comercios
              con recargo, donde order.subtotal es lo que pagó el cliente. */}
          <Row
            label="Subtotal"
            value={formatARS(Number(order.base_subtotal))}
          />
          <Row
            label={`Envío${
              order.distance_km
                ? ` (${Number(order.distance_km).toFixed(1)} km)`
                : ""
            }`}
            value={formatARS(Number(order.delivery_fee))}
          />
          <Row
            label="Cargo de servicio"
            value={formatARS(mpServiceFee(Number(order.subtotal)))}
          />
          {/* Sin esta fila, en un comercio con recargo la cuenta de arriba no
              cierra con el Total. Sólo aparece cuando hay recargo. */}
          {Number(order.markup_amount) > 0 ? (
            <Row
              label="Otros cargos"
              value={formatARS(Number(order.markup_amount))}
            />
          ) : null}
          {Number(order.discount) > 0 ? (
            <Row
              label="Descuento (cupón)"
              value={`- ${formatARS(Number(order.discount))}`}
            />
          ) : null}
          <Row
            label="Total"
            bold
            value={formatARS(orderTotalCharged(order))}
          />
          <p className="text-label-md text-on-surface-variant pt-1">
            Pago:{" "}
            {order.payment_method === "cash" ? "Efectivo" : "Mercado Pago"}
            {order.cash_change_for
              ? ` (cambio para ${formatARS(Number(order.cash_change_for))})`
              : ""}
          </p>
        </div>
        {/* Este número tiene que ser EXACTAMENTE el mismo que ve el rider en
            su pantalla al entregar la plata (ver /rider/[id]). Si difieren, la
            discusión pasa en el mostrador. */}
        {order.payment_method === "cash" && (
          <div className="mt-3 bg-tertiary-container/30 rounded-xl px-4 py-3 flex items-start gap-2">
            <Wallet className="size-4 text-tertiary shrink-0 mt-0.5" />
            {/* Este número tiene que ser EXACTAMENTE el mismo que ve el
                repartidor en su pantalla al entregar la plata (/rider/[id]).
                Si difieren, la discusión pasa en el mostrador. */}
            <div className="text-body-sm text-on-surface">
              {order.external_delivery &&
              order.external_delivery_by !== "business" ? (
                /* Repartidor externo puesto por Piki: paga en el local al
                   retirar (para no volver) y después le cobra el total al
                   cliente. Le decimos al comercio cuánto tiene que recibir,
                   que es lo único que necesita controlar en el mostrador.
                   Desde el 10/08 deja el total completo — su precio se cierra
                   al terminar el viaje, así que Piki le paga por afuera y no
                   hay nada que descontar en el mostrador. */
                <p>
                  El repartidor te deja{" "}
                  <strong>{formatARS(externalRiderDropoff(order))}</strong> en
                  efectivo cuando retira el pedido, y después le cobra{" "}
                  {formatARS(Number(order.total))} al cliente. Su envío lo paga
                  Piki: no le pongas nada vos.
                </p>
              ) : order.external_delivery ? (
                <p>
                  Tu repartidor cobra{" "}
                  <strong>{formatARS(Number(order.total))}</strong> en efectivo
                  al cliente. Pagale lo que te cobre por la entrega
                  {order.external_delivery_cost != null
                    ? ` (${formatARS(Number(order.external_delivery_cost))})`
                    : ""}{" "}
                  y quedate con el resto.
                </p>
              ) : (
                <p>
                  El repartidor cobra{" "}
                  <strong>{formatARS(Number(order.total))}</strong> al cliente,
                  se queda con su envío y te trae{" "}
                  <strong>
                    {formatARS(
                      Math.max(
                        0,
                        Number(order.total) -
                          Number(order.rider_payout_delivery_fee ?? order.delivery_fee),
                      ),
                    )}
                  </strong>{" "}
                  cuando pasa por el local.
                </p>
              )}
              {/* El monto sale de businessCashDebt() y NO de (comisión + cargo
                  de servicio): con delivery externo el repartidor ya se llevó
                  lo suyo del efectivo, así que sumar las dos puntas le anunciaba
                  al comercio más deuda de la que la base le iba a cobrar. */}
              {/* El neto y la deuda de comisión son del dueño.
                  Lo de arriba —cuánto cobra el repartidor, cuánto le deja al
                  local— es lo que el mostrador necesita para controlar la caja,
                  y se queda. Esto es la venta ya neta y el porcentaje que paga
                  el comercio: con dos o tres pedidos el empleado arma la
                  facturación completa del local. Es la misma plata que el
                  tablero se toma el trabajo de esconderle. */}
              {esDueno &&
                order.commission_debtor === "business" &&
                businessCashDebt(order) > 0 && (
                  <p className="text-on-surface-variant mt-2">
                    De eso te quedan{" "}
                    <strong className="text-on-surface">
                      {formatARS(Number(order.business_payout))}
                    </strong>
                    . Los {formatARS(businessCashDebt(order))} restantes son de
                    Piki (comisión + cargo de servicio, descontando el envío del
                    repartidor): no se los des al repartidor, te los descontamos
                    de tu próximo pedido con Mercado Pago.
                  </p>
                )}
            </div>
          </div>
        )}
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
