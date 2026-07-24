import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { getAdminClient } from "@/lib/supabase/admin";
import { createMPPreference, getPlatformAccessToken } from "@/lib/mercadopago";
import { optionsLabel } from "@/lib/order-options";
import { mpServiceFee } from "@/lib/utils";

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
        `id, order_number, subtotal, total, commission_amount, discount,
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
    const commissionAmount = Number(order.commission_amount ?? 0);
    const discount = Number(order.discount ?? 0);

    // Cargo de servicio: cubre el costo real de MP. Va íntegro a Piki (se
    // suma al marketplace_fee).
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
      // Cupón: la checkout-form ya le mostró al cliente que iba a pagar
      // subtotal + serviceFee - discount por MP — sin esta línea se le
      // cobraba el precio completo pese al descuento aplicado.
      ...(discount > 0
        ? [{ name: "Descuento", quantity: 1, unit_price: -discount }]
        : []),
    ];

    // marketplace_fee = comisión Piki + cargo de servicio, menos el
    // descuento de cupón — el cupón lo absorbe Piki, no el comercio: el
    // comercio tiene que cobrar lo mismo que si no hubiera cupón
    // (subtotal − comisión). El envío lo cobra el rider directamente al cliente.
    const marketplaceFee = Math.max(0, commissionAmount + serviceFee - discount);

    // Como MP no permite un marketplace_fee negativo, cuando el cupón supera
    // lo que Piki cobra (comisión + servicio) el comercio cobraría de menos.
    // Registramos cuánto le queda debiendo Piki al comercio para reintegrárselo
    // por afuera (se muestra en /admin-piki/liquidacion). Solo aplica al split
    // (collector = comercio); en settles_via_platform Piki cobra todo y ya
    // liquida el neto correcto, y en efectivo el comercio cobra completo del
    // rider — en esos casos el reintegro es 0.
    const businessCouponReimbursement = isPlatformCollector
      ? 0
      : Math.max(0, discount - commissionAmount - serviceFee);

    const preference = await createMPPreference({
      orderId: order.id,
      items,
      marketplaceFee,
      businessAccessToken: collectorAccessToken,
      isPlatformCollector,
    });

    // Guardar el ID de preferencia + el reintegro pendiente al comercio
    // (best-effort; no bloquea el checkout)
    const { error: prefIdError } = await admin
      .from("orders")
      .update({
        mp_preference_id: preference.id,
        business_coupon_reimbursement: businessCouponReimbursement,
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
