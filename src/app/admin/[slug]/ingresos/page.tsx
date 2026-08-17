import Link from "next/link";
import { orderCode } from "@/lib/order-code";
import { notFound } from "next/navigation";
import { Wallet, TrendingUp, Receipt } from "@/components/icons";
import {
  getMyBusinessBySlug,
  getBusinessEarnings,
  getBusinessBalance,
} from "@/lib/owner-queries";
import { formatARS, formatDateAR, formatDateTimeAR } from "@/lib/utils";
import { comisionEfectiva } from "@/lib/commission";
import { BusinessBalanceCard } from "./_balance";

export default async function BusinessIncomePage(props: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await props.params;
  const business = await getMyBusinessBySlug(slug);
  if (!business) notFound();

  const [earnings, balance] = await Promise.all([
    getBusinessEarnings(business.id),
    getBusinessBalance(business.id),
  ]);

  const comision = comisionEfectiva(business);
  const standardRate = comision.standardRate;
  const bonusRate = comision.rate;
  // Puede haber dos beneficios a la vez: el propio del comercio y la promo de
  // lanzamiento de su ciudad. Manda la fecha del que está rigiendo el precio,
  // que es lo único que el comercio necesita saber.
  const bonusPropioHasta = business.commission_rate_bonus_until
    ? new Date(business.commission_rate_bonus_until)
    : null;
  const bonusUntil = comision.promoCiudadHasta ?? bonusPropioHasta;
  const bonusActive = bonusUntil !== null && bonusUntil > new Date();

  return (
    // En desktop los números y la tabla toman la columna principal y las
    // tarjetas de "Cómo cobrás" pasan a un riel al costado: son explicación,
    // no dato, y abajo de la tabla empujaban una pantalla entera de scroll.
    <div className="px-4 md:px-8 py-6 max-w-4xl lg:max-w-6xl mx-auto">
      <div className="mb-5">
        <h1 className="text-headline-lg font-bold">Ingresos</h1>
        <p className="text-body-sm text-on-surface-variant">
          {business.name} · últimos 30 días
        </p>
      </div>

      <div className="lg:grid lg:grid-cols-[minmax(0,1fr)_320px] lg:gap-6 lg:items-start">
      <div className="min-w-0">
      <section className="grid grid-cols-1 sm:grid-cols-3 gap-3 mb-6">
        <SummaryCard
          icon={<Wallet className="size-5" />}
          label="Hoy"
          amount={earnings.today.payout}
          subtitle={`Bruto ${formatARS(earnings.today.subtotal)}`}
          orders={earnings.today.orders}
          highlight
        />
        <SummaryCard
          icon={<TrendingUp className="size-5" />}
          label="Esta semana"
          amount={earnings.week.payout}
          subtitle={`Bruto ${formatARS(earnings.week.subtotal)}`}
          orders={earnings.week.orders}
        />
        <SummaryCard
          icon={<Receipt className="size-5" />}
          label="Últimos 30 días"
          amount={earnings.range.payout}
          subtitle={`Comisión Piki ${formatARS(earnings.range.commission)}`}
          orders={earnings.range.orders}
        />
      </section>

      <BusinessBalanceCard balance={balance} />

      <section className="bg-surface-container-lowest rounded-2xl p-5 shadow-card">
        <h2 className="text-headline-md font-semibold mb-3">
          Últimos pedidos entregados
        </h2>
        {earnings.recent.length === 0 ? (
          <p className="text-body-md text-on-surface-variant text-center py-6">
            Todavía no hay entregas en los últimos 30 días.
          </p>
        ) : (
          <div className="overflow-x-auto -mx-5 px-5">
            <table className="w-full text-body-sm">
              <thead>
                <tr className="text-left text-label-md text-on-surface-variant border-b border-outline-variant/40">
                  <th className="py-2 pr-3 font-semibold">#</th>
                  <th className="py-2 pr-3 font-semibold">Fecha</th>
                  <th className="py-2 pr-3 font-semibold text-right">Total</th>
                  <th className="py-2 pr-3 font-semibold text-right">
                    Comisión Piki
                  </th>
                  <th className="py-2 font-semibold text-right">
                    Pago al comercio
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-outline-variant/40">
                {earnings.recent.map((o) => (
                  <tr key={o.id}>
                    <td className="py-2 pr-3 font-semibold">
                      <Link
                        href={`/admin/${slug}/pedidos/${o.id}`}
                        className="hover:text-primary"
                      >
                        #{orderCode(o.id)}
                      </Link>
                    </td>
                    <td className="py-2 pr-3 text-on-surface-variant whitespace-nowrap">
                      {o.delivered_at
                        ? formatDateTimeAR(o.delivered_at, {
                            dateStyle: "short",
                            timeStyle: "short",
                          })
                        : "—"}
                    </td>
                    <td className="py-2 pr-3 text-right">
                      {formatARS(o.total)}
                    </td>
                    <td className="py-2 pr-3 text-right text-on-surface-variant">
                      -{formatARS(o.commission_amount)}
                    </td>
                    <td className="py-2 text-right font-bold text-primary">
                      {formatARS(o.business_payout)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      </div>{/* ── fin columna principal ── */}

      {/* Las explicaciones van al costado en desktop y después de los datos en
          mobile: sirven la primera semana y después son ruido. El que entra a
          Ingresos viene a ver números. sticky para que acompañen la tabla. */}
      <aside className="mt-6 lg:mt-0 space-y-3 lg:sticky lg:top-6">
        <h2 className="text-headline-md font-semibold">Cómo cobrás</h2>
      <div className="bg-primary-container/20 border border-primary/30 rounded-2xl p-5">
        <p className="text-body-md font-bold mb-1">
          Cobrás directo en tu cuenta de Mercado Pago.
        </p>
        <p className="text-body-sm text-on-surface-variant">
          Cada pedido entregado se acredita automáticamente en tu cuenta de MP
          con la comisión de Piki ya descontada. Si tenés comisión pendiente de
          pedidos en efectivo, también se descuenta ahí. Arriba tenés el
          desglose por pedido.
        </p>
      </div>
      <div
        className={
          "rounded-2xl p-4 border " +
          (bonusActive
            ? "bg-tertiary-container/30 border-tertiary/40"
            : "bg-surface-container-lowest border-outline-variant/40")
        }
      >
        {bonusActive && bonusUntil ? (
          <>
            <p className="text-body-md font-bold mb-1">
              {bonusRate === 0
                ? "Sin comisión"
                : bonusRate < standardRate
                  ? `Comisión bonificada del ${bonusRate}%`
                  : `Comisión del ${bonusRate}%, congelada`}{" "}
              hasta el{" "}
              {formatDateAR(bonusUntil, {
                day: "2-digit",
                month: "2-digit",
                year: "numeric",
              })}
              .
            </p>
            <p className="text-body-sm text-on-surface-variant">
              {bonusRate !== standardRate
                ? `Después pasa a ${standardRate}%, que es la tarifa estándar. `
                : "Después sigue igual: no tenemos previsto aumentarla, y si " +
                  "alguna vez cambiara te avisamos con un mes de anticipación. "}
              Si tenés dudas, escribinos a soporte.
            </p>
          </>
        ) : (
          <>
            <p className="text-body-md font-bold mb-1">
              Comisión actual: {standardRate}% sobre el subtotal.
            </p>
            <p className="text-body-sm text-on-surface-variant">
              {comision.promoCiudadPendiente
                ? `Cuando Piki abra en tu ciudad vas a tener ${
                    comision.promoCiudadRate === 0
                      ? "0% de comisión"
                      : `${comision.promoCiudadRate}% de comisión`
                  } durante los primeros ${
                    business.city_ref?.launch_commission_days ?? 30
                  } días.`
                : bonusUntil
                  ? `Tu bonificación finalizó el ${formatDateAR(bonusUntil, {
                      day: "2-digit",
                      month: "2-digit",
                      year: "numeric",
                    })}.`
                  : `Se aplicará una bonificación durante los primeros 3 meses desde la activación.`}
            </p>
          </>
        )}
      </div>
      </aside>
      </div>{/* ── fin grilla ── */}
    </div>
  );
}

function SummaryCard({
  icon,
  label,
  amount,
  subtitle,
  orders,
  highlight = false,
}: {
  icon: React.ReactNode;
  label: string;
  amount: number;
  subtitle?: string;
  orders: number;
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
      {subtitle && (
        <p
          className={
            "text-label-md " +
            (highlight ? "text-on-primary" : "text-on-surface-variant")
          }
        >
          {subtitle}
        </p>
      )}
      <p
        className={
          "text-label-md mt-0.5 " +
          (highlight ? "text-on-primary" : "text-on-surface-variant")
        }
      >
        {orders} {orders === 1 ? "pedido" : "pedidos"}
      </p>
    </div>
  );
}
