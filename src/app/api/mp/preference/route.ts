import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { getAdminClient } from "@/lib/supabase/admin";
import { createMPPreference, getPlatformAccessToken } from "@/lib/mercadopago";
import { optionsLabel } from "@/lib/order-options";
import { mpServiceFee } from "@/lib/utils";

// Nunca exprimir la parte del comercio hasta el límite. Con el payout entero
// como único tope, el marketplace_fee máximo daba exactamente el monto de la
// transacción (los términos se cancelan: comisión + cargo − descuento +
// subtotal − comisión = subtotal + cargo − descuento).
//
// Y "cero" no es el piso real: de la parte del comercio Mercado Pago descuenta
// además su propia comisión por procesar el pago (~6,3% + IVA), que sale del
// lado del collector y no del de Piki. Si le dejamos apenas un poco, MP se lo
// come entero y el comercio termina en casi nada — o en negativo.
//
// El tope es barato: en régimen normal un recupero usa ~12% del payout, así
// que sólo actúa en el caso patológico.
const RECOVERY_SHARE_HARD_CAP = 0.95;

function clamp01(value: unknown, fallback: number): number {
  const n = Number(value);
  return Number.isFinite(n) ? Math.min(1, Math.max(0, n)) : fallback;
}

// Cuánto de la deuda del comercio entra en este pedido. business_recoverable_debt
// ya descuenta lo recuperado y lo reservado en otras preferencias sin pagar, así
// que dos checkouts en paralelo no cobran la misma deuda dos veces.
// commission_recovery_rate es cuánto de la deuda se intenta recuperar (1 = todo);
// commission_recovery_max_share es cuánto del pedido se puede usar para eso.
async function computeDebtRecovery({
  admin,
  businessId,
  orderId,
  isPlatformCollector,
  businessPayout,
}: {
  admin: ReturnType<typeof getAdminClient>;
  businessId: string;
  // Se excluye de las reservas: si no, un reintento de pago de este mismo
  // pedido ve su propia reserva y calcula que no queda deuda por recuperar.
  orderId: string;
  isPlatformCollector: boolean;
  businessPayout: number;
}): Promise<number> {
  // Sin split no hay fee que inflar: Piki ya cobra el 100% y le liquida al
  // comercio por afuera, así que ahí la deuda se descuenta en la liquidación.
  if (isPlatformCollector || businessPayout <= 0) return 0;

  try {
    const [{ data: debt, error: debtError }, { data: settings }] = await Promise.all([
      admin.rpc("business_recoverable_debt", {
        p_business_id: businessId,
        p_exclude_order_id: orderId,
      }),
      admin
        .from("platform_settings")
        .select("key, value")
        .in("key", ["commission_recovery_rate", "commission_recovery_max_share"]),
    ]);
    if (debtError) throw debtError;

    const pending = Number(debt ?? 0);
    if (!Number.isFinite(pending) || pending <= 0) return 0;

    const byKey = new Map((settings ?? []).map((s) => [s.key, s.value]));
    const rate = clamp01(byKey.get("commission_recovery_rate"), 1);
    // El tope duro se aplica aunque el setting venga en 1: la razón de existir
    // de esta perilla es que el collector nunca quede en cero, así que no se
    // puede configurar de vuelta el problema que evita.
    const maxShare = Math.min(
      RECOVERY_SHARE_HARD_CAP,
      clamp01(byKey.get("commission_recovery_max_share"), 0.8),
    );

    const cap = Math.floor(businessPayout * maxShare);
    return Math.max(0, Math.min(Math.round(pending * rate), cap));
  } catch (err) {
    // Un fallo acá no puede dejar al cliente sin pagar: se cobra la comisión
    // normal y la deuda queda para el próximo pedido.
    console.error("[MP preference] No se pudo calcular el recupero de deuda:", err);
    return 0;
  }
}

export async function POST(req: NextRequest) {
  try {
    const { orderId } = await req.json();
    if (!orderId) {
      return NextResponse.json({ error: "orderId requerido" }, { status: 400 });
    }

    // Verificar que el usuario está autenticado
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) {
      return NextResponse.json({ error: "No autenticado" }, { status: 401 });
    }

    const admin = getAdminClient();

    // Obtener el pedido con datos del comercio e items.
    // Solo aceptamos órdenes en pending_payment — si fue cancelada
    // (auto-cancel tras 45 min u otro motivo) no generamos preferencia.
    const { data: order, error: orderErr } = await admin
      .from("orders")
      .select(
        `id, order_number, subtotal, total, commission_amount, markup_amount, discount, delivery_fee,
         discount_by_business, customer_id, guest_token,
         business:businesses!orders_business_id_fkey (
           id, name, mp_access_token, settles_via_platform
         ),
         items:order_items ( product_name, quantity, unit_price, selected_options )`,
      )
      .eq("id", orderId)
      .eq("customer_id", user.id)
      .eq("payment_method", "mercadopago")
      .eq("status", "pending_payment")
      .maybeSingle();

    if (orderErr || !order) {
      return NextResponse.json(
        { error: "Pedido no encontrado" },
        { status: 404 },
      );
    }

    const business = order.business as {
      id: string;
      name: string;
      mp_access_token: string | null;
      settles_via_platform: boolean;
    } | null;

    if (!business) {
      return NextResponse.json(
        { error: "Este comercio todavía no tiene Mercado Pago conectado" },
        { status: 400 },
      );
    }

    // Excepción puntual: comercios `settles_via_platform` no tienen cuenta MP
    // propia — Piki cobra en su propia cuenta y liquida el resto por afuera.
    const isPlatformCollector = !business.mp_access_token && business.settles_via_platform;
    const collectorAccessToken = business.mp_access_token ?? getPlatformAccessToken();

    if (!business.mp_access_token && !business.settles_via_platform) {
      return NextResponse.json(
        { error: "Este comercio todavía no tiene Mercado Pago conectado" },
        { status: 400 },
      );
    }

    const subtotal = Number(order.subtotal ?? 0);
    // Lo que Piki se lleva de los ítems: la comisión y, en los comercios con
    // recargo, el recargo (ahí la comisión es 0 y el comercio cobra lo que
    // cargó). Todas las cuentas de abajo —el fee del split, el tope del recupero
    // de deuda, el reintegro por cupón— trabajan con "lo de Piki", así que se
    // suman acá una sola vez. Para un comercio sin recargo markup_amount es 0 y
    // nada cambia.
    const commissionAmount =
      Number(order.commission_amount ?? 0) + Number(order.markup_amount ?? 0);
    const discount = Number(order.discount ?? 0);
    // El envío ahora se cobra online junto con todo lo demás. Antes lo pagaba
    // el cliente en mano a quien entregaba, y eso hacía imposible conciliar la
    // entrega con repartidor del comercio: cobraba en la puerta y no había
    // forma de recuperar la diferencia sin hacerlo volver al local. Ahora la
    // plata entra por acá y Piki le liquida a quien entregó.
    const deliveryFee = Number(order.delivery_fee ?? 0);

    // Quién bancó el descuento. Lo decidió create_order al crear el pedido y
    // quedó congelado en la fila: no se vuelve a mirar el cupón, porque entre
    // que se creó el pedido y este reintento de pago el comercio pudo editarlo
    // o borrarlo, y el reparto de un pedido viejo cambiaría solo.
    //
    // En false —que es TODO lo que existía antes de los cupones del comercio, y
    // todo pedido sin cupón o con cupón de Piki— las tres cuentas de abajo
    // quedan idénticas a como estaban: los términos con `discount` se anulan.
    const discountByBusiness = Boolean(order.discount_by_business);
    // Lo que el comercio se banca de su propio bolsillo. 0 cuando el cupón es
    // de Piki.
    const discountDelComercio = discountByBusiness ? discount : 0;

    // Cargo de servicio: lo paga el cliente por el uso de la plataforma y va
    // íntegro a Piki (se suma al marketplace_fee). NO es el costo de procesar
    // el pago: ese lo cobra Mercado Pago y se lo descuenta al comercio, que es
    // el collector del split. Piki no lo paga — el marketplace_fee le entra
    // completo (verificado sobre pagos reales).
    const serviceFee = mpServiceFee(subtotal);

    const items = [
      ...(
        order.items as Array<{
          product_name: string;
          quantity: number;
          unit_price: number;
          selected_options: unknown;
        }>
      ).map((i) => {
        const opts = optionsLabel(i.selected_options);
        return {
          name: opts ? `${i.product_name} (${opts})` : i.product_name,
          quantity: i.quantity,
          unit_price: Number(i.unit_price),
        };
      }),
      // Cargo de servicio como ítem separado
      ...(serviceFee > 0
        ? [{ name: "Cargo de servicio", quantity: 1, unit_price: serviceFee }]
        : []),
      // Envío: 0 en las promos de envío gratis, donde igual se le paga al
      // rider — esa diferencia la pone Piki y se liquida por fuera del pago.
      ...(deliveryFee > 0
        ? [{ name: "Envío", quantity: 1, unit_price: deliveryFee }]
        : []),
      // Cupón: la checkout-form ya le mostró al cliente que iba a pagar
      // subtotal + serviceFee - discount por MP — sin esta línea se le
      // cobraba el precio completo pese al descuento aplicado.
      ...(discount > 0
        ? [{ name: "Descuento", quantity: 1, unit_price: -discount }]
        : []),
    ];

    // marketplace_fee = comisión Piki + cargo de servicio + envío, menos el
    // descuento de cupón — el cupón lo absorbe Piki, no el comercio: el
    // comercio tiene que cobrar lo mismo que si no hubiera cupón
    // (subtotal − comisión). El envío entra acá porque lo cobra Piki online y
    // después se lo transfiere al rider (rider_payout_delivery_fee).
    //
    // Con un cupón DEL COMERCIO ese "menos el descuento" no va. Acá el collector
    // es el comercio: se queda con lo que pagó el cliente menos este fee. El
    // descuento ya viene restado de lo que pagó el cliente, así que restarlo
    // otra vez del fee se lo devuelve — el comercio cobraría igual que sin
    // cupón y Piki terminaría pagando una promo que no decidió, encima con una
    // comisión más chica. Restar sólo la parte que banca Piki deja al comercio
    // en subtotal − su descuento − comisión, que es lo que dice su payout.
    const baseMarketplaceFee = Math.max(
      0,
      commissionAmount + serviceFee + deliveryFee - (discount - discountDelComercio),
    );

    // Recupero de la deuda de comisión que el comercio acumuló en pedidos en
    // efectivo: se cobra sola inflando el fee de este pedido, sin pasarse de
    // una porción del payout para que nunca cobre $0 (ver computeDebtRecovery).
    // Lo que no entra queda para el próximo pedido.
    const debtRecovery = await computeDebtRecovery({
      admin,
      businessId: business.id,
      orderId: order.id,
      isPlatformCollector,
      // El tope del recupero se calcula sobre lo que el comercio va a cobrar de
      // verdad. Con un cupón propio eso es menos, y usar el número inflado le
      // habilitaría a Piki descontarle deuda vieja de plata que nunca va a
      // ver: justo el caso que RECOVERY_SHARE_HARD_CAP existe para evitar.
      businessPayout: Math.max(0, subtotal - discountDelComercio - commissionAmount),
    });

    const marketplaceFee = baseMarketplaceFee + debtRecovery;

    // Como MP no permite un marketplace_fee negativo, cuando el cupón supera
    // lo que Piki cobra (comisión + servicio) el comercio cobraría de menos.
    // Registramos cuánto le queda debiendo Piki al comercio para reintegrárselo
    // por afuera (se muestra en /admin-piki/liquidacion). Solo aplica al split
    // (collector = comercio); en settles_via_platform Piki cobra todo y ya
    // liquida el neto correcto, y en efectivo el comercio cobra completo del
    // rider — en esos casos el reintegro es 0.
    //
    // Con un cupón del comercio el reintegro es 0 SIEMPRE: la plata la puso el
    // comercio, Piki no le debe nada. Sin esta línea, /admin-piki/liquidacion
    // le pediría al operador que transfiera de verdad plata por una promo que
    // el comercio decidió solo — y como la comisión nueva es más chica, ese
    // max(0, …) se dispararía más seguido que hoy, no menos.
    const businessCouponReimbursement = isPlatformCollector || discountByBusiness
      ? 0
      : Math.max(0, discount - commissionAmount - serviceFee - deliveryFee);

    // Un invitado vuelve de MP muchas veces en el navegador del sistema, sin
    // la cookie de sesión. Un registrado inicia sesión y ve su pedido; un
    // invitado no tiene con qué. Sólo a ellos se les manda el token en la
    // vuelta, para que caigan en /seguimiento en vez de en el login.
    const { data: esInvitado } = await admin.rpc("es_usuario_anonimo" as never, {
      p_user: order.customer_id,
    } as never);

    const preference = await createMPPreference({
      orderId: order.id,
      items,
      marketplaceFee,
      businessAccessToken: collectorAccessToken,
      isPlatformCollector,
      guestToken: esInvitado ? (order.guest_token as string) : null,
    });

    // Guardar el ID de preferencia + el reintegro pendiente al comercio.
    // commission_debt_recovered queda anotado acá pero recién descuenta deuda
    // cuando el pago se confirma: business_balances sólo cuenta los pedidos
    // con payment_status='paid'. Si el pago no se concreta —o si después se
    // reembolsa, que deja el pedido en 'refunded'— la deuda vuelve sola.
    const { error: prefIdError } = await admin
      .from("orders")
      .update({
        mp_preference_id: preference.id,
        business_coupon_reimbursement: businessCouponReimbursement,
        commission_debt_recovered: debtRecovery,
        // Marca que este pedido va por el modelo donde el envío lo cobra Piki
        // y se lo transfiere a quien entrega. Va en true aunque el envío sea 0
        // (promo de envío gratis): al rider se le debe igual, y lo que se le
        // debe es rider_payout_delivery_fee, no lo que pagó el cliente. En los
        // pedidos anteriores al cambio se cobraba en la puerta y queda false.
        delivery_charged_online: true,
      })
      .eq("id", orderId);
    if (prefIdError) {
      console.error("[MP preference] Error guardando mp_preference_id:", prefIdError);
    }

    // En modo prueba usar sandbox_init_point, en producción init_point
    const isTest = collectorAccessToken.startsWith("TEST-");
    const checkoutUrl = isTest
      ? preference.sandbox_init_point
      : preference.init_point;

    return NextResponse.json({ checkoutUrl });
  } catch (err) {
    console.error("[MP preference]", err);
    return NextResponse.json(
      { error: "Error al crear el pago" },
      { status: 500 },
    );
  }
}
