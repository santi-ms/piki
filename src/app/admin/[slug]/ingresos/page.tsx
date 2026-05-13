import Link from "next/link";
import { notFound } from "next/navigation";
import { Wallet, TrendingUp, Receipt } from "@/components/icons";
import {
  getMyBusinessBySlug,
  getBusinessEarnings,
} from "@/lib/owner-queries";
import { formatARS } from "@/lib/utils";

export default async function BusinessIncomePage(props: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await props.params;
  const business = await getMyBusinessBySlug(slug);
  if (!business) notFound();

  const earnings = await getBusinessEarnings(business.id);

  return (
    <div className="px-4 md:px-8 py-6 max-w-4xl mx-auto">
      <div className="mb-5">
        <h1 className="text-headline-lg font-bold">Ingresos</h1>
        <p className="text-body-sm text-on-surface-variant">
          {business.name} · últimos 30 días
        </p>
      </div>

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

      <section className="bg-primary-container/20 border border-primary/30 rounded-2xl p-5 mb-6">
        <p className="text-body-md">
          El pago se acredita semanalmente.{" "}
          <span className="font-bold">
            Total a cobrar de esta semana:{" "}
            {formatARS(earnings.pendingPayout)}
          </span>
        </p>
        <p className="text-label-md text-on-surface-variant mt-1">
          Calculado sobre los pedidos entregados de la semana en curso.
        </p>
      </section>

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
                        #{o.order_number}
                      </Link>
                    </td>
                    <td className="py-2 pr-3 text-on-surface-variant whitespace-nowrap">
                      {o.delivered_at
                        ? new Date(o.delivered_at).toLocaleString("es-AR", {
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
          (highlight ? "text-on-primary/90" : "text-on-surface-variant")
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
            (highlight ? "text-on-primary/80" : "text-on-surface-variant")
          }
        >
          {subtitle}
        </p>
      )}
      <p
        className={
          "text-label-md mt-0.5 " +
          (highlight ? "text-on-primary/80" : "text-on-surface-variant")
        }
      >
        {orders} {orders === 1 ? "pedido" : "pedidos"}
      </p>
    </div>
  );
}
