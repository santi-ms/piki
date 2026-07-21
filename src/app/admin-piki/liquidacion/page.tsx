import Link from "next/link";
import { getAdminClient } from "@/lib/supabase/admin";
import { formatARS } from "@/lib/utils";
import { ArrowLeft, Bike, Store } from "@/components/icons";
import { EmptyState } from "@/components/empty-state";

export default async function LiquidacionPage() {
  const supabase = getAdminClient();

  // Arranque del día de hoy en hora Argentina, en UTC, para filtrar
  // delivered_at (guardado en UTC) correctamente.
  const nowAR = new Date(
    new Date().toLocaleString("en-US", { timeZone: "America/Argentina/Buenos_Aires" }),
  );
  const startOfTodayAR = new Date(nowAR.getFullYear(), nowAR.getMonth(), nowAR.getDate());
  const startOfTodayUTC = new Date(startOfTodayAR.getTime() + 3 * 60 * 60 * 1000);

  // Riders con sus saldos y nombres
  const [balancesRes, ridersRes, settingsRes, businessesRes, freeDeliveryRes] =
    await Promise.all([
      supabase.from("rider_balances").select("rider_id, commission_owed, deposited, balance"),
      supabase
        .from("riders")
        .select(
          "id, user_id, dni, vehicle_type, status, profile:profiles!riders_user_id_fkey(full_name)",
        )
        .neq("status", "rejected"),
      supabase
        .from("platform_settings")
        .select("value")
        .eq("key", "rider_debt_block_threshold")
        .maybeSingle(),
      supabase
        .from("business_settlements_summary")
        .select(
          "business_id, business_name, slug, total_settled_lifetime, total_settled_month, total_settled_today, delivered_count_lifetime",
        )
        .order("total_settled_month", { ascending: false }),
      supabase
        .from("orders")
        .select(
          "rider_id, delivery_fee, rider_payout_delivery_fee, discount, payment_method, rider:riders!orders_rider_id_fkey(user_id, profile:profiles!riders_user_id_fkey(full_name))",
        )
        .eq("status", "delivered")
        .not("rider_id", "is", null)
        .gte("delivered_at", startOfTodayUTC.toISOString()),
    ]);

  const balances = balancesRes.data ?? [];
  const riders = ridersRes.data ?? [];
  const threshold = Number(settingsRes.data?.value ?? 10000);
  const businesses = businessesRes.data ?? [];

  // Pedidos de hoy donde Piki le debe plata al rider, por dos motivos:
  //  1. Envío gratis: Piki cubrió el envío (rider_payout_delivery_fee >
  //     delivery_fee), que normalmente el cliente le paga directo al rider.
  //  2. Descuento en efectivo: el cliente usó un cupón y pagó de menos, pero
  //     el rider igual le deja al comercio su parte completa — Piki le
  //     reintegra el descuento para que no ponga plata de su bolsillo.
  const owedByRider = new Map<
    string,
    { name: string; freeDelivery: number; discount: number; count: number }
  >();
  for (const o of freeDeliveryRes.data ?? []) {
    if (!o.rider_id) continue;
    const freeDeliveryDiff =
      Number(o.rider_payout_delivery_fee ?? 0) - Number(o.delivery_fee ?? 0);
    const discountReimbursement =
      o.payment_method === "cash" ? Number(o.discount ?? 0) : 0;
    if (freeDeliveryDiff <= 0 && discountReimbursement <= 0) continue;
    const riderRow = Array.isArray(o.rider) ? o.rider[0] : o.rider;
    const profile = riderRow
      ? Array.isArray(riderRow.profile)
        ? riderRow.profile[0]
        : riderRow.profile
      : null;
    const cur = owedByRider.get(o.rider_id) ?? {
      name: profile?.full_name ?? "Sin nombre",
      freeDelivery: 0,
      discount: 0,
      count: 0,
    };
    cur.freeDelivery += Math.max(0, freeDeliveryDiff);
    cur.discount += discountReimbursement;
    cur.count += 1;
    owedByRider.set(o.rider_id, cur);
  }
  const owedRows = Array.from(owedByRider.values())
    .map((r) => ({ ...r, owed: r.freeDelivery + r.discount }))
    .sort((a, b) => b.owed - a.owed);
  const owedTotal = owedRows.reduce((sum, r) => sum + r.owed, 0);

  // Combino riders con sus balances. Filtro los que tienen actividad (deuda o
  // depósitos) — los nuevos sin movimientos no son interesantes acá.
  const balanceByRider = new Map(
    balances.map((b) => [b.rider_id, b]),
  );
  const ridersWithBalance = riders
    .map((r) => {
      const b = balanceByRider.get(r.id);
      const profile = Array.isArray(r.profile) ? r.profile[0] : r.profile;
      return {
        ...r,
        full_name: profile?.full_name ?? "Sin nombre",
        commission_owed: Number(b?.commission_owed ?? 0),
        deposited: Number(b?.deposited ?? 0),
        balance: Number(b?.balance ?? 0),
      };
    })
    .filter((r) => r.commission_owed > 0 || r.deposited > 0)
    .sort((a, b) => b.balance - a.balance);

  const totalOwed = ridersWithBalance.reduce(
    (sum, r) => sum + Math.max(0, r.balance),
    0,
  );

  return (
    <div className="space-y-8">
      <div className="flex items-center gap-3">
        <Link
          href="/admin-piki"
          className="size-10 rounded-full bg-surface-container-low flex items-center justify-center"
          aria-label="Volver"
        >
          <ArrowLeft className="size-5" />
        </Link>
        <div>
          <h1 className="text-headline-lg font-bold">Liquidación</h1>
          <p className="text-body-sm text-on-surface-variant">
            Saldos de riders y resumen por comercio.
          </p>
        </div>
      </div>

      <section className="bg-surface-container-lowest rounded-2xl p-5 shadow-card">
        <p className="text-label-md text-on-surface-variant uppercase tracking-wide mb-1">
          Riders te deben
        </p>
        <p className="text-headline-lg font-bold text-primary">
          {formatARS(totalOwed)}
        </p>
        <p className="text-body-sm text-on-surface-variant mt-2">
          Comisiones acumuladas sin depositar. Umbral de bloqueo:{" "}
          {formatARS(threshold)}.
        </p>
      </section>

      {owedRows.length > 0 && (
        <section className="bg-tertiary-container/30 rounded-2xl p-5 shadow-card">
          <p className="text-label-md text-on-tertiary-container uppercase tracking-wide mb-1">
            Vos le debés a los riders — hoy
          </p>
          <p className="text-headline-lg font-bold text-on-tertiary-container">
            {formatARS(owedTotal)}
          </p>
          <p className="text-body-sm text-on-tertiary-container/80 mt-2 mb-3">
            Reintegros que tenés que transferirle a cada rider por tu cuenta:
            envío gratis (el cliente no lo pagó pero el rider igual cobra) y
            cupones en efectivo (el cliente pagó de menos pero el rider dejó al
            comercio su parte completa).
          </p>
          <ul className="divide-y divide-outline-variant/40">
            {owedRows.map((r) => (
              <li key={r.name} className="py-2 flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <span className="text-body-md font-semibold block">{r.name}</span>
                  <span className="text-label-md text-on-tertiary-container/70">
                    {r.freeDelivery > 0 ? `Envío ${formatARS(r.freeDelivery)}` : ""}
                    {r.freeDelivery > 0 && r.discount > 0 ? " · " : ""}
                    {r.discount > 0 ? `Cupones ${formatARS(r.discount)}` : ""}
                  </span>
                </div>
                <span className="font-bold text-on-tertiary-container shrink-0">
                  {formatARS(r.owed)}
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section>
        <header className="flex items-baseline justify-between mb-3">
          <h2 className="text-headline-md font-bold flex items-center gap-2">
            <Bike className="size-5" /> Riders
          </h2>
          <span className="text-label-md text-on-surface-variant">
            {ridersWithBalance.length}{" "}
            {ridersWithBalance.length === 1 ? "con movimientos" : "con movimientos"}
          </span>
        </header>

        {ridersWithBalance.length === 0 ? (
          <EmptyState
            icon={<Bike className="size-9" />}
            title="Sin movimientos de plata"
            description="Cuando un rider entregue un pedido en efectivo, aparece su saldo acá."
          />
        ) : (
          <ul className="space-y-3">
            {ridersWithBalance.map((r) => {
              const blocked = r.balance > threshold;
              return (
                <li
                  key={r.id}
                  className={`bg-surface-container-lowest rounded-2xl p-5 shadow-card border ${
                    blocked
                      ? "border-error/60"
                      : r.balance > 0
                        ? "border-tertiary/40"
                        : "border-transparent"
                  }`}
                >
                  <div className="flex items-start justify-between gap-3 flex-wrap mb-2">
                    <div>
                      <p className="text-body-md font-semibold">
                        {r.full_name}
                      </p>
                      <p className="text-label-md text-on-surface-variant">
                        DNI {r.dni} · {r.vehicle_type}
                        {blocked ? " · 🚫 superó umbral" : ""}
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="text-label-md text-on-surface-variant">
                        Saldo
                      </p>
                      <p
                        className={`text-headline-md font-bold ${
                          r.balance > 0 ? "text-primary" : "text-success"
                        }`}
                      >
                        {formatARS(Math.max(0, r.balance))}
                      </p>
                    </div>
                  </div>
                  <div className="grid grid-cols-3 gap-2 text-label-md text-on-surface-variant mb-3">
                    <span>
                      Acumulado:{" "}
                      <span className="text-on-surface font-semibold">
                        {formatARS(r.commission_owed)}
                      </span>
                    </span>
                    <span>
                      Depositado:{" "}
                      <span className="text-on-surface font-semibold">
                        {formatARS(r.deposited)}
                      </span>
                    </span>
                  </div>
                  <Link
                    href={`/admin-piki/liquidacion/rider/${r.id}`}
                    className="inline-block bg-primary text-on-primary px-4 py-2 rounded-full text-label-md font-bold"
                  >
                    Ver detalle y registrar depósito
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <section>
        <header className="flex items-baseline justify-between mb-3">
          <h2 className="text-headline-md font-bold flex items-center gap-2">
            <Store className="size-5" /> Comercios — facturación
          </h2>
        </header>
        {businesses.length === 0 ? (
          <EmptyState
            icon={<Store className="size-9" />}
            title="Sin comercios"
            description="Cuando aprobes comercios y reciban pedidos, aparece la facturación acá."
          />
        ) : (
          <div className="overflow-x-auto bg-surface-container-lowest rounded-2xl shadow-card">
            <table className="w-full text-body-sm">
              <thead>
                <tr className="text-left text-label-md text-on-surface-variant border-b border-outline-variant/40">
                  <th className="py-3 px-4 font-semibold">Comercio</th>
                  <th className="py-3 px-4 font-semibold text-right">Hoy</th>
                  <th className="py-3 px-4 font-semibold text-right">Mes</th>
                  <th className="py-3 px-4 font-semibold text-right">Total</th>
                  <th className="py-3 px-4 font-semibold text-right">Pedidos</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-outline-variant/40">
                {businesses.map((b) => (
                  <tr key={b.business_id}>
                    <td className="py-2 px-4 font-semibold">
                      <Link
                        href={`/admin/${b.slug}`}
                        className="hover:text-primary"
                      >
                        {b.business_name}
                      </Link>
                    </td>
                    <td className="py-2 px-4 text-right">
                      {formatARS(Number(b.total_settled_today))}
                    </td>
                    <td className="py-2 px-4 text-right">
                      {formatARS(Number(b.total_settled_month))}
                    </td>
                    <td className="py-2 px-4 text-right font-semibold">
                      {formatARS(Number(b.total_settled_lifetime))}
                    </td>
                    <td className="py-2 px-4 text-right text-on-surface-variant">
                      {b.delivered_count_lifetime}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <p className="text-label-md text-on-surface-variant mt-2">
          Los comercios cobran al toque del rider (modelo efectivo). Esta tabla
          muestra solo facturación para reportes; no hay pendientes de pago.
        </p>
      </section>
    </div>
  );
}
