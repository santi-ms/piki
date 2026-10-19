import Link from "next/link";
import { getAdminClient } from "@/lib/supabase/admin";
import { formatARS } from "@/lib/utils";
import { ArrowLeft, Bike, Store } from "@/components/icons";
import { EmptyState } from "@/components/empty-state";
import { getAdminCityId, getAdminCityBusinessIds } from "@/lib/admin-city";
import { AdminCityBadge } from "../_components/admin-city-badge";
import { MarkCouponReimbursedButton } from "./mark-coupon-reimbursed-button";
import { BusinessDepositButton } from "./business-deposit-button";
import { RiderPayoutButton } from "./rider-payout-button";

export default async function LiquidacionPage() {
  const supabase = getAdminClient();

  // Arranque del día de hoy en hora Argentina, en UTC, para filtrar
  // delivered_at (guardado en UTC) correctamente.
  const nowAR = new Date(
    new Date().toLocaleString("en-US", { timeZone: "America/Argentina/Buenos_Aires" }),
  );
  const startOfTodayAR = new Date(nowAR.getFullYear(), nowAR.getMonth(), nowAR.getDate());
  const startOfTodayUTC = new Date(startOfTodayAR.getTime() + 3 * 60 * 60 * 1000);

  // Filtro de ciudad global: riders por city_id; pedidos y facturación por sus
  // comercios (los pedidos no tienen city_id). null = todas las ciudades.
  const [cityId, cityBizIds] = await Promise.all([
    getAdminCityId(),
    getAdminCityBusinessIds(),
  ]);

  let ridersQ = supabase
    .from("riders")
    .select(
      "id, user_id, dni, vehicle_type, status, profile:profiles!riders_user_id_fkey(full_name)",
    )
    .neq("status", "rejected");
  if (cityId) ridersQ = ridersQ.eq("city_id", cityId);

  // Los pedidos MP del modelo nuevo NO entran acá: su envío completo ya vive
  // en rider_payout_balances, que es un saldo acumulado y no una vista del
  // día. Contarlos en los dos lados duplicaría lo que se le debe al rider.
  let freeDeliveryQ = supabase
    .from("orders")
    .select(
      "rider_id, delivery_fee, rider_payout_delivery_fee, discount, payment_method, rider:riders!orders_rider_id_fkey(user_id, profile:profiles!riders_user_id_fkey(full_name))",
    )
    .eq("status", "delivered")
    .not("rider_id", "is", null)
    .eq("delivery_charged_online", false)
    .gte("delivered_at", startOfTodayUTC.toISOString());
  if (cityBizIds) freeDeliveryQ = freeDeliveryQ.in("business_id", cityBizIds);

  // Reintegros de cupón pendientes hacia los comercios (pedidos MP split donde
  // el cupón superó la comisión de Piki). Solo entregados y sin marcar como
  // pagados. Sin tope de fecha: es una deuda que se arrastra hasta transferirla.
  let bizReimbQ = supabase
    .from("orders")
    .select(
      "business_id, order_number, business_coupon_reimbursement, delivered_at, business:businesses!orders_business_id_fkey(name, slug)",
    )
    .eq("status", "delivered")
    .gt("business_coupon_reimbursement", 0)
    .is("business_coupon_reimbursed_at", null)
    .order("delivered_at", { ascending: true });
  if (cityBizIds) bizReimbQ = bizReimbQ.in("business_id", cityBizIds);

  let settlementsQ = supabase
    .from("business_settlements_summary")
    .select(
      "business_id, business_name, slug, total_settled_lifetime, total_settled_month, total_settled_today, delivered_count_lifetime",
    )
    .order("total_settled_month", { ascending: false });
  let bizBalancesQ = supabase
    .from("business_balances")
    .select("business_id, business_name, slug, commission_owed, recovered_via_mp, deposited, balance");
  // Acotar en la base evita descargar saldos de todas las ciudades para
  // después descartarlos en JavaScript.
  if (cityBizIds) {
    settlementsQ = settlementsQ.in("business_id", cityBizIds);
    bizBalancesQ = bizBalancesQ.in("business_id", cityBizIds);
  }

  const [
    balancesRes,
    ridersRes,
    settingsRes,
    businessesRes,
    freeDeliveryRes,
    bizReimbRes,
    bizBalancesRes,
    bizThresholdRes,
    riderPayoutsRes,
  ] =
    await Promise.all([
      supabase.from("rider_balances").select("rider_id, commission_owed, deposited, balance"),
      ridersQ,
      supabase
        .from("platform_settings")
        .select("value")
        .eq("key", "rider_debt_block_threshold")
        .maybeSingle(),
      settlementsQ,
      freeDeliveryQ,
      bizReimbQ,
      bizBalancesQ,
      supabase
        .from("platform_settings")
        .select("value")
        .eq("key", "business_debt_block_threshold")
        .maybeSingle(),
      supabase
        .from("rider_payout_balances")
        .select("rider_id, earned, paid, balance"),
    ]);

  // Si alguna de las nueve consultas falla, cortamos acá.
  //
  // Antes todas caían en `?? []` o en un valor por defecto, y como las secciones
  // de deuda están condicionadas a `length > 0`, una consulta caída se veía
  // EXACTAMENTE igual que no deberle nada a nadie: la sección desaparecía y la
  // página quedaba limpia. El operador cerraba el mes concluyendo que estaba al
  // día. En una pantalla de plata, "no sé" y "cero" no pueden verse igual.
  //
  // Ojo con maybeSingle(): cuando no hay fila devuelve data null SIN error, así
  // que un umbral no configurado no dispara este corte — sigue usando su default.
  const fallas: string[] = [
    ["saldos de riders", balancesRes.error],
    ["riders", ridersRes.error],
    ["umbral de deuda de riders", settingsRes.error],
    ["facturación por comercio", businessesRes.error],
    ["envíos gratis de hoy", freeDeliveryRes.error],
    ["reintegros de cupón", bizReimbRes.error],
    ["saldos de comercios", bizBalancesRes.error],
    ["umbral de deuda de comercios", bizThresholdRes.error],
    ["envíos de Mercado Pago pendientes", riderPayoutsRes.error],
  ]
    .filter(([, err]) => err)
    .map(([nombre, err]) => `${nombre}: ${(err as { message: string }).message}`);

  if (fallas.length > 0) {
    return (
      <div className="space-y-6">
        <div className="flex items-center gap-3">
          <Link
            href="/admin-piki"
            className="size-10 rounded-full bg-surface-container-low flex items-center justify-center"
            aria-label="Volver"
          >
            <ArrowLeft className="size-5" />
          </Link>
          <h1 className="text-headline-lg font-bold">Liquidación</h1>
        </div>
        <div className="bg-error-container text-on-error-container rounded-2xl p-5 space-y-2">
          <p className="font-bold">No pudimos cargar los saldos.</p>
          <p className="text-body-sm">
            No confíes en esta pantalla hasta que cargue bien: los números que
            falten se verían como deuda cero. Recargá, y si sigue igual, revisá
            la base antes de pagar nada.
          </p>
          <ul className="text-body-sm list-disc pl-5">
            {fallas.map((f) => (
              <li key={f} className="font-mono">
                {f}
              </li>
            ))}
          </ul>
        </div>
      </div>
    );
  }

  const balances = balancesRes.data ?? [];
  const riders = ridersRes.data ?? [];
  const threshold = Number(settingsRes.data?.value ?? 10000);
  // La vista de facturación no tiene city_id; la acotamos a los comercios de la
  // ciudad elegida (null = todas).
  const businesses = (businessesRes.data ?? []).filter(
    (b) => !cityBizIds || (b.business_id != null && cityBizIds.includes(b.business_id)),
  );

  // Pedidos de hoy donde Piki le debe el envío al rider: promociones de envío
  // gratis pagadas con Mercado Pago, donde el rider no toca plata en la puerta
  // y su envío no viajó dentro del pago (delivery_charged_online = false).
  //
  // Ya NO se reintegra el descuento del cupón, y en efectivo tampoco se
  // reintegra el envío. Los dos venían del modelo viejo, en el que el rider le
  // entregaba al comercio el subtotal completo y ponía plata de su bolsillo.
  // Con el modelo actual (mig. 88) el rider cobra `total` y se descuenta su
  // envío en el acto — se lo dice la propia pantalla del pedido: "quedate con
  // tu envío completo, el descuento lo pone Piki, no vos". Pagárselo de nuevo
  // acá era darle dos veces la misma plata.
  const owedByRider = new Map<
    string,
    { name: string; freeDelivery: number; discount: number; count: number }
  >();
  for (const o of freeDeliveryRes.data ?? []) {
    if (!o.rider_id) continue;
    const cobroEnLaPuerta = o.payment_method === "cash";
    const freeDeliveryDiff = cobroEnLaPuerta
      ? 0
      : Number(o.rider_payout_delivery_fee ?? 0) - Number(o.delivery_fee ?? 0);
    const discountReimbursement = 0;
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

  // Reintegros de cupón pendientes agrupados por comercio.
  const bizReimbByBusiness = new Map<
    string,
    { name: string; slug: string; amount: number; count: number }
  >();
  for (const o of bizReimbRes.data ?? []) {
    if (!o.business_id) continue;
    const biz = Array.isArray(o.business) ? o.business[0] : o.business;
    const cur = bizReimbByBusiness.get(o.business_id) ?? {
      name: biz?.name ?? "Sin nombre",
      slug: biz?.slug ?? "",
      amount: 0,
      count: 0,
    };
    cur.amount += Number(o.business_coupon_reimbursement ?? 0);
    cur.count += 1;
    bizReimbByBusiness.set(o.business_id, cur);
  }
  const bizReimbRows = Array.from(bizReimbByBusiness.entries())
    .map(([businessId, r]) => ({ businessId, ...r }))
    .sort((a, b) => b.amount - a.amount);
  const bizReimbTotal = bizReimbRows.reduce((sum, r) => sum + r.amount, 0);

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

  // Comisión de pedidos en efectivo que los comercios todavía no saldaron. Se
  // cobra sola descontándose de sus pedidos con Mercado Pago, así que en
  // general esta lista está vacía o con saldos chicos — un comercio que se
  // queda arriba es señal de que casi no está vendiendo por MP.
  const bizThreshold = Number(bizThresholdRes.data?.value ?? 25000);
  const businessesWithDebt = (bizBalancesRes.data ?? [])
    .filter(
      (b) =>
        (!cityBizIds || (b.business_id != null && cityBizIds.includes(b.business_id))) &&
        // <> 0 y no > 0: un saldo negativo significa que Piki le debe al
        // comercio (puso el cupón de su bolsillo entregando con su propio
        // repartidor) y también tiene que verse acá.
        (Number(b.commission_owed ?? 0) !== 0 || Number(b.deposited ?? 0) > 0),
    )
    .map((b) => ({
      businessId: b.business_id as string,
      name: b.business_name ?? "Sin nombre",
      slug: b.slug ?? "",
      commissionOwed: Number(b.commission_owed ?? 0),
      recoveredViaMp: Number(b.recovered_via_mp ?? 0),
      deposited: Number(b.deposited ?? 0),
      balance: Number(b.balance ?? 0),
    }))
    .sort((a, b) => b.balance - a.balance);

  // Sólo lo que efectivamente te deben: los saldos a favor del comercio no
  // se restan de este total, se muestran por fila.
  // Envíos de pedidos con Mercado Pago que cobró Piki y todavía no le
  // transfirió al rider. En efectivo no entra nada: ahí el rider se descontó
  // el envío en la puerta.
  const payoutByRider = new Map(
    (riderPayoutsRes.data ?? []).map((p) => [p.rider_id as string, p]),
  );
  const ridersToPay = riders
    .map((r) => {
      const p = payoutByRider.get(r.id);
      const profile = Array.isArray(r.profile) ? r.profile[0] : r.profile;
      return {
        riderId: r.id,
        name: profile?.full_name ?? "Sin nombre",
        earned: Number(p?.earned ?? 0),
        paid: Number(p?.paid ?? 0),
        balance: Number(p?.balance ?? 0),
      };
    })
    .filter((r) => r.balance > 0)
    .sort((a, b) => b.balance - a.balance);
  const ridersToPayTotal = ridersToPay.reduce((sum, r) => sum + r.balance, 0);

  const bizDebtTotal = businessesWithDebt.reduce(
    (sum, b) => sum + Math.max(0, b.balance),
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
          <div className="flex items-center gap-3">
            <h1 className="text-headline-lg font-bold">Liquidación</h1>
            <AdminCityBadge />
          </div>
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

      {bizReimbRows.length > 0 && (
        <section className="bg-primary-container/20 rounded-2xl p-5 shadow-card">
          <p className="text-label-md text-on-primary-container uppercase tracking-wide mb-1">
            Vos le debés a los comercios — cupón de bienvenida
          </p>
          <p className="text-headline-lg font-bold text-on-primary-container">
            {formatARS(bizReimbTotal)}
          </p>
          <p className="text-body-sm text-on-primary-container/80 mt-2 mb-3">
            En pedidos con Mercado Pago donde el cupón de bienvenida superó la
            comisión de Piki, el comercio cobró de menos. Transferile esta
            diferencia y marcala como pagada.
          </p>
          <ul className="divide-y divide-outline-variant/40">
            {bizReimbRows.map((r) => (
              <li
                key={r.businessId}
                className="py-2 flex items-center justify-between gap-3"
              >
                <div className="min-w-0">
                  <span className="text-body-md font-semibold block">{r.name}</span>
                  <span className="text-label-md text-on-primary-container/70">
                    {r.count} {r.count === 1 ? "pedido" : "pedidos"}
                  </span>
                </div>
                <div className="flex items-center gap-3 shrink-0">
                  <span className="font-bold text-on-primary-container">
                    {formatARS(r.amount)}
                  </span>
                  <MarkCouponReimbursedButton businessId={r.businessId} />
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}

      {ridersToPay.length > 0 && (
        <section className="bg-error-container/25 border border-error/30 rounded-2xl p-5 shadow-card">
          <p className="text-label-md text-on-surface-variant uppercase tracking-wide mb-1">
            Le debés a los riders — envíos de pedidos con Mercado Pago
          </p>
          <p className="text-headline-lg font-bold text-error">
            {formatARS(ridersToPayTotal)}
          </p>
          <p className="text-body-sm text-on-surface-variant mt-2 mb-3">
            El cliente pagó el envío online y esa plata la cobraste vos.
            Transferísela al rider y registrá el pago acá. Los envíos de pedidos
            en efectivo no aparecen: esos el rider ya se los cobró en la puerta.
          </p>
          <ul className="divide-y divide-outline-variant/40">
            {ridersToPay.map((r) => (
              <li
                key={r.riderId}
                className="py-3 flex items-center justify-between gap-3 flex-wrap"
              >
                <div className="min-w-0">
                  <span className="text-body-md font-semibold block">{r.name}</span>
                  <span className="text-label-md text-on-surface-variant">
                    Acumulado {formatARS(r.earned)}
                    {r.paid > 0 ? ` · pagado ${formatARS(r.paid)}` : ""}
                  </span>
                </div>
                <div className="flex items-center gap-3 shrink-0">
                  <span className="font-bold tabular-nums text-error">
                    {formatARS(r.balance)}
                  </span>
                  <RiderPayoutButton
                    riderId={r.riderId}
                    riderName={r.name}
                    balance={r.balance}
                  />
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}

      {businessesWithDebt.length > 0 && (
        <section className="bg-surface-container-lowest rounded-2xl p-5 shadow-card">
          <p className="text-label-md text-on-surface-variant uppercase tracking-wide mb-1">
            Comercios te deben — comisión de efectivo
          </p>
          <p className="text-headline-lg font-bold text-primary">
            {formatARS(bizDebtTotal)}
          </p>
          <p className="text-body-sm text-on-surface-variant mt-2 mb-3">
            Se cobra sola descontándose del marketplace_fee de sus pedidos con
            Mercado Pago, así que estos saldos deberían bajar en días. Un
            comercio que se queda arriba es señal de que casi no está vendiendo
            por MP. Umbral de corte de efectivo: {formatARS(bizThreshold)}.
          </p>
          <ul className="divide-y divide-outline-variant/40">
            {businessesWithDebt.map((b) => {
              const blocked = b.balance > bizThreshold;
              return (
                <li
                  key={b.businessId}
                  className="py-3 flex items-center justify-between gap-3 flex-wrap"
                >
                  <div className="min-w-0">
                    <span className="text-body-md font-semibold block">
                      {b.name}
                      {blocked && (
                        <span className="ml-2 text-label-md font-bold text-error">
                          sin efectivo
                        </span>
                      )}
                    </span>
                    <span className="text-label-md text-on-surface-variant">
                      Acumulada {formatARS(b.commissionOwed)} · descontada{" "}
                      {formatARS(b.recoveredViaMp)}
                      {b.deposited > 0
                        ? ` · depositada ${formatARS(b.deposited)}`
                        : ""}
                    </span>
                  </div>
                  <div className="flex items-center gap-3 shrink-0">
                    <span
                      className={`font-bold tabular-nums ${
                        blocked
                          ? "text-error"
                          : b.balance < 0
                            ? "text-success"
                            : "text-on-surface"
                      }`}
                    >
                      {b.balance < 0 ? "-" : ""}
                      {formatARS(Math.abs(b.balance))}
                    </span>
                    <BusinessDepositButton
                      businessId={b.businessId}
                      businessName={b.name}
                      balance={b.balance}
                    />
                  </div>
                </li>
              );
            })}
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
