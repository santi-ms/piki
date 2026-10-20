import Link from "next/link";
import { orderCode } from "@/lib/order-code";
import { redirect } from "next/navigation";
import { Bike, BookOpen, Clock, MapPin, Wallet, X, Ban } from "@/components/icons";
import { EmptyState } from "@/components/empty-state";
import {
  getMyRider,
  getAvailablePickups,
  getMyActiveDeliveries,
} from "@/lib/rider-queries";
import { formatARS } from "@/lib/utils";
import { getCurrentUser } from "@/lib/supabase/auth";
import { AvailabilityToggle } from "./_components/availability-toggle";
import { ClaimButton } from "./_components/claim-button";
import { NewPickupAlert } from "./_components/new-pickup-alert";
import { PedirReactivacion } from "./_components/pedir-reactivacion";
import { OrdersWatcher } from "@/components/realtime/orders-watcher";
import { PushToggle } from "@/components/push-toggle";

export default async function RiderHome() {
  const [rider, user] = await Promise.all([getMyRider(), getCurrentUser()]);
  if (!rider) redirect("/rider/onboarding");

  if (rider.status !== "active") {
    const isPending = rider.status === "pending_approval";
    const isRejected = rider.status === "rejected";
    // Suspendido por no entrar en 15 días, que es distinto de suspendido por
    // Piki: al primero se le dice el motivo exacto y se le da la puerta para
    // volver; al segundo no, porque ahí hubo una decisión detrás.
    const porInactividad =
      rider.status === "suspended" && rider.suspended_reason === "inactividad";
    return (
      <div className="px-4 py-10 max-w-md mx-auto space-y-5">
        <div className="bg-surface-container-lowest rounded-2xl p-8 shadow-card text-center">
          <div className="size-16 mx-auto rounded-full bg-primary-container/30 flex items-center justify-center mb-4 text-primary">
            {isPending ? (
              <Clock className="size-7" />
            ) : isRejected ? (
              <X className="size-7" />
            ) : (
              <Ban className="size-7" />
            )}
          </div>
          <h1 className="text-headline-lg font-bold mb-2">
            {isPending && "Estamos revisando tu solicitud"}
            {isRejected && "Tu solicitud fue rechazada"}
            {!isPending && !isRejected && "Tu cuenta de rider está suspendida"}
          </h1>
          <p className="text-body-md text-on-surface-variant">
            {isPending &&
              "Te avisamos por email apenas te habilitemos para hacer entregas (24-48hs hábiles)."}
            {isRejected &&
              "Si pensás que es un error, escribinos a soporte."}
            {porInactividad &&
              "Tu cuenta de rider fue suspendida ya que hace más de 15 días que no ingresás. Si querés volver a repartir, pedinos que la habilitemos."}
            {!isPending && !isRejected && !porInactividad &&
              "Contactanos para resolver el motivo."}
          </p>

          {porInactividad && (
            <div className="mt-5">
              <PedirReactivacion
                yaPedido={Boolean(rider.reactivation_requested_at)}
              />
            </div>
          )}
        </div>

        {isPending && (
          <div className="bg-surface-container-lowest rounded-2xl p-6 shadow-card space-y-4">
            <div>
              <p className="text-headline-md font-bold mb-1">
                Mientras esperás
              </p>
              <p className="text-body-sm text-on-surface-variant">
                Dejá la app lista para que apenas te aprobemos puedas arrancar
                a repartir.
              </p>
            </div>
            <div className="bg-surface-container-low rounded-xl p-3">
              <p className="text-body-sm font-semibold mb-1">
                Activá las notificaciones
              </p>
              <p className="text-label-md text-on-surface-variant mb-2">
                Así te avisamos al toque cuando hay pedidos cerca tuyo.
              </p>
              <PushToggle label="Avisarme cuando haya pedidos" />
            </div>
            <ul className="text-label-md text-on-surface-variant space-y-2">
              <li>
                <strong className="text-on-surface">Cómo cobrás:</strong>{" "}
                cobrás el costo de envío directo del cliente en cada entrega,
                en efectivo o por transferencia.
              </li>
              <li>
                <strong className="text-on-surface">Horario:</strong> vos elegís
                cuándo estar online. No hay turnos mínimos.
              </li>
              <li>
                <strong className="text-on-surface">Relación:</strong>{" "}
                trabajás como repartidor independiente, sin relación de
                dependencia.
              </li>
            </ul>
          </div>
        )}
      </div>
    );
  }

  const [pickups, mine] = await Promise.all([
    getAvailablePickups(rider.city_id),
    getMyActiveDeliveries(rider.id),
  ]);

  return (
    <div className="px-4 md:px-8 py-6 max-w-3xl mx-auto">
      {/* Los pedidos en pending_payment todavía no existen para el rider: el
          comercio ni los vio. Sin este filtro, cada checkout iniciado en
          cualquier ciudad le despertaba un render completo al rider — y un
          cliente que reintenta el pago genera varios seguidos. */}
      <OrdersWatcher
        channel={`rider-home:${rider.id}`}
        filter="status=neq.pending_payment"
      />
      <NewPickupAlert count={pickups.length} />
      <div className="flex items-center justify-between gap-4 mb-6">
        <div>
          <h1 className="text-headline-lg font-bold">
            {user?.user_metadata?.full_name
              ? `¡Hola, ${(user.user_metadata.full_name as string).split(" ")[0]}!`
              : "¡Hola!"}
          </h1>
          <p className="text-body-sm text-on-surface-variant">
            {rider.total_deliveries} entregas ·{" "}
            {rider.vehicle_type === "moto"
              ? "Moto"
              : rider.vehicle_type === "auto"
              ? "Auto"
              : rider.vehicle_type === "bicicleta"
              ? "Bici"
              : "A pie"}
            {rider.vehicle_plate ? ` · ${rider.vehicle_plate}` : ""}
          </p>
        </div>
        <AvailabilityToggle current={rider.availability as string} />
      </div>

      {mine.length > 0 && (
        <section className="mb-8">
          <h2 className="text-headline-md font-semibold mb-3">
            En curso ({mine.length})
          </h2>
          <ul className="space-y-3">
            {mine.map((o) => (
              <li key={o.id}>
                <Link
                  href={`/rider/${o.id}`}
                  className="block bg-primary-container/10 border border-primary/30 rounded-2xl p-4 shadow-card"
                >
                  <div className="flex items-center justify-between mb-1">
                    <p className="text-body-md font-semibold">
                      Pedido #{orderCode(o.id)}
                    </p>
                    <span className="text-label-md font-semibold px-2 py-0.5 rounded-full bg-primary text-on-primary">
                      {o.status === "preparing" ? "En preparación" : o.status === "ready_for_pickup" || o.status === "awaiting_rider" ? "Listo para retirar" : "En camino"}
                    </span>
                  </div>
                  <p className="text-body-sm text-on-surface-variant">
                    {o.business?.name} · {o.business?.street} {o.business?.number ?? ""}
                  </p>
                  <p className="text-body-md font-bold text-primary mt-1">
                    +{formatARS(Number(o.rider_payout_delivery_fee))}
                  </p>
                  <p className="text-body-sm font-semibold mt-2">
                    {o.status === "preparing" ? "Esperá la confirmación del comercio" : o.status === "ready_for_pickup" || o.status === "awaiting_rider" ? "Ver retiro y cómo llegar" : "Ver entrega, contacto y cobro"}
                  </p>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      <div className="mb-4 flex flex-wrap items-center gap-2">
        <PushToggle label="Avisarme cuando haya pedidos" />
        <Link
          href="/rider/ganancias"
          className="inline-flex items-center gap-1.5 bg-surface-container-low border border-outline-variant/60 hover:bg-surface-container text-body-sm font-semibold px-4 min-h-[44px] rounded-full"
        >
          <Wallet className="size-4" />
          Mis ganancias
        </Link>
        <Link
          href="/rider/ayuda"
          className="inline-flex items-center gap-1.5 bg-surface-container-low border border-outline-variant/60 hover:bg-surface-container text-body-sm font-semibold px-4 min-h-[44px] rounded-full"
        >
          <BookOpen className="size-4" />
          Cómo funciona
        </Link>
      </div>

      <section>
        <h2 className="text-headline-md font-semibold mb-3">
          Pedidos disponibles ({pickups.length})
        </h2>
        {pickups.length === 0 ? (
          <EmptyState
            icon={<Bike className="size-9" />}
            title="No hay pedidos esperando"
            description="Te avisamos apenas aparezca uno. Activá las notificaciones para no perderte ninguno."
          />
        ) : (
          <ul className="space-y-3">
            {pickups.map((o) => {
              const addr = (o.delivery_address_snapshot ?? {}) as Record<
                string,
                string | number | null
              >;
              return (
                <li
                  key={o.id}
                  className="bg-surface-container-lowest rounded-2xl p-4 shadow-card"
                >
                  <div className="flex items-center justify-between gap-3 mb-2">
                    <div className="min-w-0">
                      <p className="text-body-md font-semibold">
                        Pedido #{orderCode(o.id)}
                      </p>
                      {/* El método de pago cambia el viaje: en efectivo cobrás
                          en la puerta y después volvés al comercio a dejar la
                          plata; en Mercado Pago no tocás un peso. El rider
                          decide si lo toma acá, así que el dato va acá. */}
                      {o.payment_method === "cash" ? (
                        <span className="inline-flex items-center gap-1 text-label-md font-semibold px-2 py-0.5 rounded-full bg-tertiary-container/50 text-on-tertiary-container mt-1">
                          <Wallet className="size-3" />
                          Cobrás {formatARS(Number(o.total))} en efectivo
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-label-md font-semibold px-2 py-0.5 rounded-full bg-primary-container/30 text-on-surface mt-1">
                          <Wallet className="size-3" />
                          Pagado online — no cobrás nada
                        </span>
                      )}
                    </div>
                    <span className="text-headline-md font-bold text-primary shrink-0">
                      +{formatARS(Number(o.delivery_fee))}
                    </span>
                  </div>
                  <div className="space-y-1 text-body-sm">
                    <p className="flex items-start gap-2">
                      <Bike className="size-4 mt-0.5 text-primary shrink-0" />
                      <span>
                        <span className="font-semibold">{o.business?.name}</span>
                        <br />
                        <span className="text-on-surface-variant">
                          {o.business?.street} {o.business?.number ?? ""}
                        </span>
                      </span>
                    </p>
                    <p className="flex items-start gap-2">
                      <MapPin className="size-4 mt-0.5 text-secondary shrink-0" />
                      <span>
                        <span className="font-semibold">Entregar en</span>
                        <br />
                        <span className="text-on-surface-variant">
                          {addr.street
                            ? `${addr.street} ${addr.number ?? ""}${addr.neighborhood ? ` · ${addr.neighborhood}` : ""}`
                            : addr.neighborhood
                              ? `${addr.neighborhood}`
                              : "Dirección disponible al tomar el pedido"}
                        </span>
                      </span>
                    </p>
                    {o.distance_km ? (
                      <p className="flex items-center gap-2 text-on-surface-variant">
                        <Clock className="size-4" />
                        {Number(o.distance_km).toFixed(1)} km
                      </p>
                    ) : null}
                  </div>
                  <div className="mt-3">
                    <ClaimButton orderId={o.id} />
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}
