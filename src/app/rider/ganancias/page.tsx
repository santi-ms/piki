import Link from "next/link";
import { orderCode } from "@/lib/order-code";
import { redirect } from "next/navigation";
import { ArrowLeft, Wallet, TrendingUp, Receipt } from "@/components/icons";
import { getCurrentUserWithRole } from "@/lib/supabase/auth";
import {
  getMyRider,
  getMyRiderEarnings,
  getMyRiderBalance,
  getMyRiderPayoutBalance,
  getMyRendicionFlota,
} from "@/lib/rider-queries";
import { formatARS, formatDateTimeAR } from "@/lib/utils";
import { PayoutDataForm } from "./payout-data-form";

export default async function RiderEarningsPage() {
  const { user, role } = await getCurrentUserWithRole();
  if (!user) redirect("/iniciar-sesion?next=/rider/ganancias");
  if (role && role !== "rider" && role !== "admin") redirect("/inicio");

  const rider = await getMyRider();
  if (!rider) redirect("/rider/onboarding");

  const [earnings, balance, payout, rendicion] = await Promise.all([
    getMyRiderEarnings(rider.id),
    getMyRiderBalance(rider.id),
    getMyRiderPayoutBalance(rider.id),
    getMyRendicionFlota(rider),
  ]);
  const isBlocked = balance.balance > balance.threshold;

  return (
    <div className="px-4 md:px-8 py-6 max-w-3xl mx-auto">
      <div className="flex items-center gap-3 mb-5">
        <Link
          href="/rider"
          className="size-10 rounded-full bg-surface-container-low flex items-center justify-center"
          aria-label="Volver"
        >
          <ArrowLeft className="size-5" />
        </Link>
        <div>
          <h1 className="text-headline-lg font-bold">Mis ganancias</h1>
          <p className="text-body-sm text-on-surface-variant">
            Últimos 30 días
          </p>
        </div>
      </div>

      {/* La comisión de los pedidos en efectivo ahora la debe el comercio, no
          el rider: al retirar le entregás el subtotal completo y listo. Este
          bloque sólo aparece si te quedó saldo del modelo anterior — ya no
          crece con los pedidos nuevos. */}
      {balance.balance > 0 && (
        <section
          className={`rounded-2xl p-5 mb-6 shadow-card ${
            isBlocked
              ? "bg-error text-on-error"
              : "bg-tertiary-container/40 text-on-tertiary-container"
          }`}
        >
          <p className="text-label-md font-semibold uppercase tracking-wide opacity-90 mb-1">
            Saldo pendiente del sistema anterior
          </p>
          <p className="text-headline-lg font-bold">
            {formatARS(balance.balance)}
          </p>
          <p className="text-body-sm opacity-90 mt-2">
            Quedó de cuando la comisión de los pedidos en efectivo la
            depositaba el rider. Acumulado {formatARS(balance.commissionOwed)},
            depositado {formatARS(balance.deposited)}.{" "}
            <span className="font-semibold">
              Este saldo ya no crece: ahora la comisión la paga el comercio.
            </span>{" "}
            Escribinos por soporte para coordinar cómo saldarlo.
          </p>
          {isBlocked && (
            <p className="text-body-sm font-bold mt-3">
              Superaste el límite de {formatARS(balance.threshold)}. No vas a
              poder tomar más pedidos hasta saldar.
            </p>
          )}
        </section>
      )}

      {/* Lo que Piki le debe por los envíos de pedidos pagados online. En
          efectivo el rider ya se cobró en la puerta, así que no entra acá. */}
      {payout.balance > 0 && (
        <section className="bg-primary text-on-primary rounded-2xl p-5 shadow-card mb-6">
          <p className="text-label-md font-semibold uppercase tracking-wide opacity-90 mb-1">
            Piki te debe
          </p>
          <p className="text-headline-lg font-bold">
            {formatARS(payout.balance)}
          </p>
          <p className="text-body-sm opacity-90 mt-2">
            Son los envíos de pedidos que el cliente pagó por Mercado Pago: esa
            plata la cobramos nosotros y te la transferimos dentro de las 24 a
            48 horas de la entrega, sin que tengas que pedirla. Acumulado{" "}
            {formatARS(payout.earned)}, ya cobraste {formatARS(payout.paid)}.
          </p>
        </section>
      )}

      <PayoutDataForm
        initialAlias={rider.payout_alias}
        initialCbu={rider.payout_cbu}
        initialHolder={rider.payout_holder}
      />

      <section className="bg-primary-container/15 border border-primary/25 rounded-2xl p-4 mb-6">
        <p className="text-body-md font-bold mb-1">
          Cobrás el envío, y nada más.
        </p>
        <p className="text-body-sm text-on-surface-variant">
          <strong>En efectivo:</strong> cobrás el total al cliente, te quedás
          con tu envío y le dejás el resto al comercio.
          <br />
          <strong>En Mercado Pago:</strong> el cliente ya pagó todo online —
          no le cobres nada en la puerta. El envío te lo transferimos nosotros.
        </p>
        <p className="text-body-sm text-on-surface-variant mt-2">
          No manejás comisión ni cargos: eso lo arregla el comercio con Piki.
        </p>
      </section>

      {/* Cadetes de una empresa de mandados (DKD): cuánto del mes es de la
          empresa. Los números son los mismos que ve el dueño en su panel, así
          la rendición no se discute — pero Piki no descuenta nada: cobran el
          envío completo y rinden entre ellos como siempre. */}
      {rendicion && (
        <section className="bg-surface-container-lowest rounded-2xl p-5 shadow-card mb-6">
          <h2 className="text-headline-md font-semibold mb-1">
            Rendición con {rendicion.empresa}
          </h2>
          <p className="text-label-md text-on-surface-variant mb-3">
            Este mes · {rendicion.viajes}{" "}
            {rendicion.viajes === 1 ? "viaje" : "viajes"}
          </p>
          <dl className="text-body-sm space-y-1.5">
            <div className="flex items-center justify-between">
              <dt className="text-on-surface-variant">Envíos que hiciste</dt>
              <dd className="font-semibold text-on-surface">
                {formatARS(rendicion.total)}
              </dd>
            </div>
            <div className="flex items-center justify-between">
              <dt className="text-on-surface-variant">
                Parte de la empresa ({rendicion.pct}%)
              </dt>
              <dd className="font-semibold text-on-surface">
                −{formatARS((rendicion.total * rendicion.pct) / 100)}
              </dd>
            </div>
            <div className="flex items-center justify-between border-t border-outline-variant/40 pt-1.5">
              <dt className="font-bold text-on-surface">Te queda</dt>
              <dd className="font-bold text-primary">
                {formatARS(
                  rendicion.total - (rendicion.total * rendicion.pct) / 100,
                )}
              </dd>
            </div>
          </dl>
          <p className="text-label-md text-on-surface-variant mt-3">
            Vos cobrás el envío completo, como siempre — el {rendicion.pct}% se
            lo rendís directo a tu empresa, fuera de Piki. Tu jefe ve estos
            mismos números en su panel.
          </p>
        </section>
      )}

      {payout.payouts.length > 0 && (
        <section className="bg-surface-container-lowest rounded-2xl p-5 shadow-card mb-6">
          <h2 className="text-headline-md font-semibold mb-3">
            Transferencias que te hicimos
          </h2>
          <ul className="divide-y divide-outline-variant/40">
            {payout.payouts.map((p) => (
              <li key={p.id} className="py-2 flex items-center gap-3">
                <div className="flex-1 min-w-0">
                  <p className="text-body-md font-semibold">
                    {formatARS(p.amount)}
                  </p>
                  <p className="text-label-md text-on-surface-variant">
                    {formatDateTimeAR(p.paid_at, {
                      dateStyle: "short",
                      timeStyle: "short",
                    })}
                    {p.reference ? ` · ${p.reference}` : ""}
                  </p>
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}

      {balance.deposits.length > 0 && (
        <section className="bg-surface-container-lowest rounded-2xl p-5 shadow-card mb-6">
          <h2 className="text-headline-md font-semibold mb-3">
            Tus depósitos
          </h2>
          <ul className="divide-y divide-outline-variant/40">
            {balance.deposits.map((d) => (
              <li key={d.id} className="py-2 flex items-center gap-3">
                <div className="flex-1 min-w-0">
                  <p className="text-body-md font-semibold">
                    {formatARS(d.amount)}
                  </p>
                  <p className="text-label-md text-on-surface-variant">
                    {formatDateTimeAR(d.paid_at, {
                      dateStyle: "short",
                      timeStyle: "short",
                    })}
                    {d.reference ? ` · ${d.reference}` : ""}
                  </p>
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="grid grid-cols-1 sm:grid-cols-3 gap-3 mb-6">
        <EarningCard
          icon={<Wallet className="size-5" />}
          label="Hoy"
          amount={earnings.today}
          deliveries={earnings.deliveriesToday}
          highlight
        />
        <EarningCard
          icon={<TrendingUp className="size-5" />}
          label="Esta semana"
          amount={earnings.week}
          deliveries={earnings.deliveriesWeek}
        />
        <EarningCard
          icon={<Receipt className="size-5" />}
          label="Total (30 días)"
          amount={earnings.total}
          deliveries={earnings.deliveriesTotal}
        />
      </section>

      <section className="bg-surface-container-lowest rounded-2xl p-5 shadow-card">
        <h2 className="text-headline-md font-semibold mb-3">
          Últimas entregas
        </h2>
        {earnings.recent.length === 0 ? (
          <p className="text-body-md text-on-surface-variant text-center py-6">
            Todavía no hiciste entregas en los últimos 30 días.
          </p>
        ) : (
          <ul className="divide-y divide-outline-variant/40">
            {earnings.recent.map((d) => (
              <li key={d.id} className="py-3 flex items-center gap-3">
                <div className="flex-1 min-w-0">
                  <Link
                    href={`/rider/${d.id}`}
                    className="text-body-md font-semibold line-clamp-1 hover:text-primary"
                  >
                    Pedido #{orderCode(d.id)}
                    {d.business_name ? ` · ${d.business_name}` : ""}
                  </Link>
                  <p className="text-label-md text-on-surface-variant">
                    {d.delivered_at
                      ? formatDateTimeAR(d.delivered_at, {
                          dateStyle: "short",
                          timeStyle: "short",
                        })
                      : "—"}
                    {d.distance_km !== null
                      ? ` · ${d.distance_km.toFixed(1)} km`
                      : ""}
                  </p>
                </div>
                <p className="text-body-md font-bold text-primary shrink-0">
                  +{formatARS(d.delivery_fee)}
                </p>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

function EarningCard({
  icon,
  label,
  amount,
  deliveries,
  highlight = false,
}: {
  icon: React.ReactNode;
  label: string;
  amount: number;
  deliveries: number;
  highlight?: boolean;
}) {
  return (
    <div
      className={
        "rounded-2xl p-5 shadow-card " +
        (highlight
          ? "bg-primary text-on-primary"
          : "bg-surface-container-lowest")
      }
    >
      <div
        className={
          "flex items-center gap-2 mb-2 " +
          (highlight ? "text-on-primary" : "text-on-surface-variant")
        }
      >
        {icon}
        <span className="text-label-md font-semibold uppercase tracking-wide">
          {label}
        </span>
      </div>
      <p
        className={
          "text-headline-lg font-bold " +
          (highlight ? "text-on-primary" : "text-on-surface")
        }
      >
        {formatARS(amount)}
      </p>
      <p
        className={
          "text-label-md " +
          (highlight ? "text-on-primary" : "text-on-surface-variant")
        }
      >
        {deliveries} {deliveries === 1 ? "entrega" : "entregas"}
      </p>
    </div>
  );
}
