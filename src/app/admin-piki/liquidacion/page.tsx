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
          "rider_id, delivery_fee, rider_payout_delivery_fee, rider:riders!orders_rider_id_fkey(user_id, profile:profiles!riders_user_id_fkey(full_name))",
        )
        .eq("status", "delivered")
        .not("rider_id", "is", null)
        .gte("delivered_at", startOfTodayUTC.toISOString()),
    ]);

  const balances = balancesRes.data ?? [];
  const riders = ridersRes.data ?? [];
  const threshold = Number(settingsRes.data?.value ?? 10000);
  const businesses = businessesRes.data ?? [];

  // Pedidos de hoy donde Piki cubrió el envío (rider_payout_delivery_fee >
  // delivery_fee) — lo que hay que transferirle a cada rider por su cuenta,
  // ya que normalmente ese monto se lo cobra en efectivo/transferencia
  // directo al cliente.
  const freeDeliveryByRider = new Map<
    string,
    { name: string; owed: number; count: number }
  >();
  for (const o of freeDeliveryRes.data ?? []) {
    const diff = Number(o.rider_payout_delivery_fee ?? 0) - Number(o.delivery_fee ?? 0);
    if (diff <= 0 || !o.rider_id) continue;
    const riderRow = Array.isArray(o.rider) ? o.rider[0] : o.rider;
    const profile = riderRow
      ? Array.isArray(riderRow.profile)
        ? riderRow.profile[0]
        : riderRow.profile
      : null;
    const cur = freeDeliveryByRider.get(o.rider_id) ?? {
      name: profile?.full_name ?? "Sin nombre",
      owed: 0,
      count: 0,
    };
    cur.owed += diff;
    cur.count += 1;
    freeDeliveryByRider.set(o.rider_id, cur);
  }
  const freeDeliveryRows = Array.from(freeDeliveryByRider.values()).sort(
    (a, b) => b.owed - a.owed,
  );
  const freeDeliveryTotal = freeDeliveryRows.reduce((sum, r) => sum + r.owed, 0);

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

      {freeDeliveryRows.length > 0 && (
        <section className="bg-tertiary-container/30 rounded-2xl p-5 shadow-card">
          <p className="text-label-md text-on-tertiary-container uppercase tracking-wide mb-1">
            Vos le debés a los riders — envío gratis de hoy
          </p>
          <p className="text-headline-lg font-bold text-on-tertiary-container">
            {formatARS(freeDeliveryTotal)}
          </p>
          <p className="text-body-sm text-on-tertiary-container/80 mt-2 mb-3">
            El cliente no pagó el envío de estos pedidos (promo a cargo de
            Piki) — el rider igual entregó y cobra lo mismo de siempre. Se lo
            tenés que transferir vos aparte.
          </p>
          <ul className="divide-y divide-outline-variant/40">
            {freeDeliveryRows.map((r) => (
              <li key={r.name} className="py-2 flex items-center justify-between gap-3">
                <span className="text-body-md font-semibold">{r.name}</span>
                <span className="text-body-sm text-on-tertiary-container/80">
                  {r.count} {r.count === 1 ? "envío" : "envíos"} ·{" "}
                  <span className="font-bold text-on-tertiary-container">
                    {formatARS(r.owed)}
                  </span>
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
