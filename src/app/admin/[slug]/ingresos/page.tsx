import Link from "next/link";
import { orderCode } from "@/lib/order-code";
import { notFound } from "next/navigation";
import { Wallet, TrendingUp, Receipt } from "@/components/icons";
import {
  getMyBusinessBySlug,
  getBusinessEarnings,
  getBusinessBalance,
  getBusinessTopProducts,
  type TopProduct,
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

  const [earnings, balance, topProducts] = await Promise.all([
    getBusinessEarnings(business.id),
    getBusinessBalance(business.id),
    getBusinessTopProducts(business.id),
  ]);

  const comision = comisionEfectiva(business);
  const standardRate = comision.standardRate;
  const bonusRate = comision.rate;
  // Puede haber dos beneficios a la vez: el propio del comercio y la promo de
  // lanzamiento de su ciudad. Manda la fecha del que está rigiendo el precio,
  // que es lo único que el comercio necesita saber.
  // La fecha del beneficio que HOY fija el precio, no la de cualquiera que
  // exista: antes se mostraba siempre la de la ciudad si la había, así que a un
  // comercio con un descuento propio mejor se le anunciaba una fecha ajena.
  const bonusUntil = comision.rateHasta;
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

      <TopProductsCard
        productos={topProducts}
        clientes={earnings.range.customers}
        ticket={earnings.range.avgTicket}
      />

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
                <tr className="text-left text-label-md text-on-surface-variant border-b border-outline-variant/60">
                  <th className="py-2 pr-3 font-semibold">#</th>
                  <th className="py-2 pr-3 font-semibold">Fecha</th>
                  <th className="py-2 pr-3 font-semibold text-right">
                    Pagó el cliente
                  </th>
                  <th className="py-2 pr-3 font-semibold text-right">
                    Envío y servicio
                  </th>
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
                    <td className="py-2 pr-3 text-right tabular-nums">
                      {formatARS(o.charged)}
                    </td>
                    {/* La columna que faltaba para que la resta cierre de
                        izquierda a derecha. Sin ella, Pagó el cliente menos
                        Comisión no daba el Pago al comercio, y la diferencia
                        parecía una comisión escondida.
                        Puede dar negativo cuando un cupón de Piki supera envío
                        + servicio: ahí la plataforma puso plata y se muestra
                        sumando, no restando. */}
                    <td className="py-2 pr-3 text-right text-on-surface-variant tabular-nums">
                      {o.otros >= 0 ? "-" : "+"}
                      {formatARS(Math.abs(o.otros))}
                    </td>
                    <td className="py-2 pr-3 text-right text-on-surface-variant tabular-nums">
                      -{formatARS(o.commission_amount)}
                    </td>
                    <td className="py-2 text-right font-bold text-primary tabular-nums">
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
      {/* Dos formas de cobrar, y decir la equivocada rompe la confianza en la
          pantalla donde el comercio decide si Piki le paga bien.
          Los comercios `settles_via_platform` NO tienen cuenta de Mercado Pago
          conectada: cobra Piki el 100% y les liquida aparte. A ellos esta
          tarjeta les afirmaba que la plata les entraba sola a una cuenta que no
          tienen — y son justo los que dependen de una transferencia a mano. */}
      <div className="bg-primary-container/20 border border-primary/30 rounded-2xl p-5">
        {business.settles_via_platform ? (
          <>
            <p className="text-body-md font-bold mb-1">
              Piki cobra los pedidos y te liquida aparte.
            </p>
            <p className="text-body-sm text-on-surface-variant">
              Como no tenés una cuenta de Mercado Pago conectada, el pago del
              cliente entra a la cuenta de Piki y te transferimos lo tuyo, con
              la comisión ya descontada. Arriba tenés el desglose por pedido.
              Si querés cobrar directo y que se acredite solo, podés conectar tu
              cuenta desde Comercio.
            </p>
          </>
        ) : (
          <>
            <p className="text-body-md font-bold mb-1">
              Cobrás directo en tu cuenta de Mercado Pago.
            </p>
            <p className="text-body-sm text-on-surface-variant">
              Cada pedido entregado se acredita automáticamente en tu cuenta de
              MP con la comisión de Piki ya descontada. Si tenés comisión
              pendiente de pedidos en efectivo, también se descuenta ahí. Arriba
              tenés el desglose por pedido.
            </p>
            <p className="text-body-sm text-on-surface-variant mt-2">
              Mercado Pago te cobra aparte su propia comisión por procesar el
              pago, igual que cuando cobrás con QR en el local. Eso no lo cobra
              Piki y no aparece en esta tabla.
            </p>
          </>
        )}
      </div>
      <div
        className={
          "rounded-2xl p-4 border " +
          (bonusActive
            ? "bg-tertiary-container/30 border-tertiary/40"
            : "bg-surface-container-lowest border-outline-variant/60")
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

/**
 * Lo que más vende el comercio en los últimos 30 días.
 *
 * Si no vendió nada no se muestra nada: la sección de abajo ya dice "todavía
 * no hay entregas", y dos carteles seguidos avisando lo mismo hacen que la
 * pantalla parezca rota en vez de vacía.
 */
function TopProductsCard({
  productos,
  clientes,
  ticket,
}: {
  productos: TopProduct[];
  clientes: number;
  ticket: number;
}) {
  if (productos.length === 0) return null;

  // La barra es relativa al más vendido, no al total: lo que el comercio mira
  // acá es qué tan lejos está el segundo del primero.
  const tope = Math.max(...productos.map((p) => p.units));
  const VISIBLES = 10;
  const visibles = productos.slice(0, VISIBLES);
  const resto = productos.length - visibles.length;

  return (
    <section className="mb-6 bg-surface-container-lowest rounded-2xl p-5 shadow-card">
      <h2 className="text-headline-md font-semibold">Lo que más vendés</h2>
      <p className="text-body-sm text-on-surface-variant mb-4">
        {clientes} {clientes === 1 ? "cliente distinto" : "clientes distintos"} ·
        ticket promedio {formatARS(ticket)} · los montos son lo vendido, antes
        de la comisión
      </p>

      <ol className="space-y-3">
        {visibles.map((p, i) => (
          <li key={p.name}>
            <div className="flex items-baseline justify-between gap-3">
              <span className="text-body-md line-clamp-1">
                <span className="text-on-surface-variant tabular-nums mr-2">
                  {i + 1}
                </span>
                <span className="font-semibold">{p.name}</span>
              </span>
              <span className="shrink-0 text-body-sm font-bold text-primary tabular-nums">
                {formatARS(p.revenue)}
              </span>
            </div>
            <div className="mt-1.5 flex items-center gap-2">
              <div className="h-1.5 flex-1 rounded-full bg-surface-container-high overflow-hidden">
                <div
                  className="h-full rounded-full bg-primary/70"
                  style={{ width: `${Math.max(4, (p.units / tope) * 100)}%` }}
                />
              </div>
              <span className="shrink-0 text-label-md text-on-surface-variant tabular-nums">
                {p.units} {p.units === 1 ? "unidad" : "unidades"}
              </span>
            </div>
          </li>
        ))}
      </ol>

      {resto > 0 && (
        <p className="text-label-md text-on-surface-variant mt-3">
          Y {resto} {resto === 1 ? "producto más" : "productos más"}.
        </p>
      )}
    </section>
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
