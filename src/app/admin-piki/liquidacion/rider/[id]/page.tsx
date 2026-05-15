import Link from "next/link";
import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { formatARS } from "@/lib/utils";
import { ArrowLeft } from "@/components/icons";
import { DepositForm } from "./deposit-form";

export default async function RiderLiquidacionDetail(props: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await props.params;
  const supabase = await createClient();

  const [riderRes, balanceRes, depositsRes, ordersRes, settingsRes] =
    await Promise.all([
      supabase
        .from("riders")
        .select(
          "id, dni, vehicle_type, vehicle_plate, status, profile:profiles!riders_user_id_fkey(full_name, phone)",
        )
        .eq("id", id)
        .maybeSingle(),
      supabase
        .from("rider_balances")
        .select("commission_owed, deposited, balance")
        .eq("rider_id", id)
        .maybeSingle(),
      supabase
        .from("rider_deposits")
        .select("id, amount, paid_at, reference, notes")
        .eq("rider_id", id)
        .order("paid_at", { ascending: false }),
      supabase
        .from("orders")
        .select(
          "id, order_number, total, commission_amount, delivered_at, payment_method, business:businesses(name)",
        )
        .eq("rider_id", id)
        .eq("status", "delivered")
        .order("delivered_at", { ascending: false })
        .limit(50),
      supabase
        .from("platform_settings")
        .select("value")
        .eq("key", "rider_debt_block_threshold")
        .maybeSingle(),
    ]);

  if (!riderRes.data) notFound();
  const rider = riderRes.data;
  const profile = Array.isArray(rider.profile) ? rider.profile[0] : rider.profile;
  const balance = {
    commissionOwed: Number(balanceRes.data?.commission_owed ?? 0),
    deposited: Number(balanceRes.data?.deposited ?? 0),
    balance: Number(balanceRes.data?.balance ?? 0),
  };
  const threshold = Number(settingsRes.data?.value ?? 10000);
  const deposits = depositsRes.data ?? [];
  const orders = ordersRes.data ?? [];

  return (
    <div className="space-y-6 max-w-3xl">
      <div className="flex items-center gap-3">
        <Link
          href="/admin-piki/liquidacion"
          className="size-10 rounded-full bg-surface-container-low flex items-center justify-center"
          aria-label="Volver"
        >
          <ArrowLeft className="size-5" />
        </Link>
        <div>
          <h1 className="text-headline-lg font-bold">
            {profile?.full_name ?? "Rider"}
          </h1>
          <p className="text-body-sm text-on-surface-variant">
            DNI {rider.dni} · {rider.vehicle_type}
            {rider.vehicle_plate ? ` · ${rider.vehicle_plate}` : ""}
            {profile?.phone ? ` · ${profile.phone}` : ""}
          </p>
        </div>
      </div>

      <section className="bg-surface-container-lowest rounded-2xl p-5 shadow-card">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <Stat
            label="Saldo a depositar"
            value={formatARS(Math.max(0, balance.balance))}
            accent
          />
          <Stat
            label="Comisión acumulada"
            value={formatARS(balance.commissionOwed)}
          />
          <Stat label="Depositado" value={formatARS(balance.deposited)} />
        </div>
        {balance.balance > threshold && (
          <p className="text-body-sm text-on-error-container bg-error-container rounded-lg px-3 py-2 mt-3">
            Superó el umbral de {formatARS(threshold)} — la app le bloquea la
            toma de pedidos nuevos hasta que deposite.
          </p>
        )}
      </section>

      <section>
        <h2 className="text-headline-md font-semibold mb-3">
          Registrar depósito
        </h2>
        <DepositForm riderId={rider.id} />
      </section>

      <section className="bg-surface-container-lowest rounded-2xl p-5 shadow-card">
        <h2 className="text-headline-md font-semibold mb-3">
          Histórico de depósitos ({deposits.length})
        </h2>
        {deposits.length === 0 ? (
          <p className="text-body-sm text-on-surface-variant py-4">
            Todavía no registramos ningún depósito.
          </p>
        ) : (
          <ul className="divide-y divide-outline-variant/40">
            {deposits.map((d) => (
              <li key={d.id} className="py-2 flex items-start gap-3">
                <div className="flex-1 min-w-0">
                  <p className="text-body-md font-semibold">
                    {formatARS(Number(d.amount))}
                  </p>
                  <p className="text-label-md text-on-surface-variant">
                    {new Date(d.paid_at).toLocaleString("es-AR", {
                      dateStyle: "short",
                      timeStyle: "short",
                    })}
                    {d.reference ? ` · ${d.reference}` : ""}
                  </p>
                  {d.notes && (
                    <p className="text-label-md text-on-surface-variant mt-1">
                      {d.notes}
                    </p>
                  )}
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="bg-surface-container-lowest rounded-2xl p-5 shadow-card">
        <h2 className="text-headline-md font-semibold mb-3">
          Pedidos entregados (últimos 50)
        </h2>
        {orders.length === 0 ? (
          <p className="text-body-sm text-on-surface-variant py-4">
            Sin entregas todavía.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-body-sm">
              <thead>
                <tr className="text-left text-label-md text-on-surface-variant border-b border-outline-variant/40">
                  <th className="py-2 pr-3">#</th>
                  <th className="py-2 pr-3">Fecha</th>
                  <th className="py-2 pr-3">Comercio</th>
                  <th className="py-2 pr-3">Pago</th>
                  <th className="py-2 pr-3 text-right">Total</th>
                  <th className="py-2 text-right">Comisión</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-outline-variant/40">
                {orders.map((o) => {
                  const biz = Array.isArray(o.business) ? o.business[0] : o.business;
                  return (
                    <tr key={o.id}>
                      <td className="py-2 pr-3 font-semibold">#{o.order_number}</td>
                      <td className="py-2 pr-3 whitespace-nowrap text-on-surface-variant">
                        {o.delivered_at
                          ? new Date(o.delivered_at).toLocaleString("es-AR", {
                              dateStyle: "short",
                              timeStyle: "short",
                            })
                          : "—"}
                      </td>
                      <td className="py-2 pr-3">{biz?.name ?? "—"}</td>
                      <td className="py-2 pr-3 text-on-surface-variant">
                        {o.payment_method === "cash" ? "Efectivo" : "MP"}
                      </td>
                      <td className="py-2 pr-3 text-right">
                        {formatARS(Number(o.total))}
                      </td>
                      <td className="py-2 text-right font-semibold">
                        {o.payment_method === "cash"
                          ? formatARS(Number(o.commission_amount))
                          : "—"}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}

function Stat({
  label,
  value,
  accent,
}: {
  label: string;
  value: string;
  accent?: boolean;
}) {
  return (
    <div>
      <p className="text-label-md text-on-surface-variant uppercase tracking-wide">
        {label}
      </p>
      <p
        className={`text-headline-md font-bold ${
          accent ? "text-primary" : "text-on-surface"
        }`}
      >
        {value}
      </p>
    </div>
  );
}
